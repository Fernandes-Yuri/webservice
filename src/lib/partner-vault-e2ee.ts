/**
 * Criptografia zero-knowledge do cofre de documentos do parceiro (fluxo BYOS / Google Drive).
 *
 * Todo o material secreto (passphrase, código de recuperação, KEK, DEKs e nomes amigáveis)
 * existe apenas no navegador do operador. O servidor/Drive recebem somente blobs cifrados:
 * o envelope binário `.braga.enc` e o `manifest.enc.json`.
 *
 * Este módulo:
 * - não referencia `window`, `document`, `sessionStorage` ou `localStorage`;
 * - só usa `crypto.subtle` e `crypto.getRandomValues` (WebCrypto, presente no navegador
 *   e no Node 24), sempre dentro das funções — nada de browser API no topo do módulo;
 * - pode ser importado por código client e por rotas server para tipos.
 *
 * Envelope `.braga.enc` (inteiros big-endian):
 *
 *   magic "BRAGAENC" (8 bytes) | version u8 (=1) | flags u8 (=0) | wrappedDekLen u16
 *   | dekIv (12) | wrappedDek (wrappedDekLen) | fileIv (12) | ciphertext (resto)
 *
 * Hierarquia de chaves:
 *
 *   passphrase --PBKDF2-SHA256(600k, kdfSalt)--> 256 bits --> KEK (AES-256-GCM, exportável
 *                 apenas para permitir o wrap pela chave de recuperação)
 *   código de recuperação --PBKDF2-SHA256(600k, recoverySalt)--> KEK_rec (AES-256-GCM,
 *                 wrapKey/unwrapKey do KEK)
 *   KEK --HKDF-SHA256(salt=programId, info="patient:"+patientId)--> subchave do paciente
 *   documento: DEK aleatória por arquivo (AES-256-GCM) encapsulada pela subchave do paciente,
 *              AAD = `${programId}:${patientId}:${docId}` nos dois níveis.
 */

export const VAULT_KDF_ITERATIONS = 600_000

export interface VaultConfig {
  kdfAlgorithm: 'PBKDF2-SHA256'
  kdfSaltB64: string
  kdfIterations: number
  recoverySaltB64: string
  wrappedKekRecoveryB64: string
  kekCheckB64: string
  schemaVersion: 1
}

export interface VaultSetupResult {
  config: VaultConfig
  kek: CryptoKey
  recoveryCode: string
}

export interface VaultManifestEntry {
  docId: string
  docKind: string
  friendlyName: string
  fileSizeBytes: number
  ciphertextSha256Hex: string
  savedAtISO: string
}

export interface VaultManifest {
  schemaVersion: 1
  entries: VaultManifestEntry[]
}

/** Credencial inválida: passphrase errada ou código de recuperação errado. */
export class VaultLockedError extends Error {
  constructor(message = 'Cofre bloqueado: credencial inválida.') {
    super(message)
    this.name = 'VaultLockedError'
  }
}

/** Dado público adulterado ou envelope/manifest fora do formato (falha fechada). */
export class VaultTamperError extends Error {
  constructor(message = 'Dado do cofre adulterado ou fora do formato esperado.') {
    super(message)
    this.name = 'VaultTamperError'
  }
}

// ---------------------------------------------------------------------------
// Constantes de formato
// ---------------------------------------------------------------------------

/** ASCII "BRAGAENC". */
const ENVELOPE_MAGIC = [0x42, 0x52, 0x41, 0x47, 0x41, 0x45, 0x4e, 0x43] as const
const ENVELOPE_VERSION = 1
const ENVELOPE_FLAGS = 0
const ENVELOPE_PREFIX_BYTES = 12 // magic (8) + version (1) + flags (1) + wrappedDekLen (2)
const GCM_IV_BYTES = 12
const GCM_TAG_BYTES = 16
const AES_KEY_BYTES = 32
const SALT_BYTES = 16
const RECOVERY_ENTROPY_BYTES = 20
const RECOVERY_CODE_CHARS = 32
const RECOVERY_CODE_GROUP_SIZE = 5
const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const CHECK_TEXT = 'braga-vault-check-v1'
const MANIFEST_ENVELOPE_VERSION = 1
const MIN_PASSPHRASE_LENGTH = 12
const MAX_KDF_ITERATIONS = 10_000_000
const MAX_WRAPPED_DEK_BYTES = 1024
const MAX_IDENTIFIER_LENGTH = 256
/** Tamanho fixo do blob `wrappedKekRecoveryB64`: IV (12) + DEK/KEK (32) + tag GCM (16). */
const WRAPPED_KEK_RECOVERY_BYTES = GCM_IV_BYTES + AES_KEY_BYTES + GCM_TAG_BYTES
/** Usages do KEK: check de passphrase + unwrap/wrap pela chave de recuperação. */
const KEK_USAGES: KeyUsage[] = ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']

const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/
const SHA256_HEX_PATTERN = /^[0-9a-f]{64}$/

// ---------------------------------------------------------------------------
// Utilidades de bytes / base64 / entropia
// ---------------------------------------------------------------------------

function getCryptoApi(): Crypto {
  const cryptoApi = typeof globalThis === 'undefined' ? undefined : globalThis.crypto
  if (!cryptoApi || !cryptoApi.subtle || !cryptoApi.getRandomValues) {
    throw new Error('WebCrypto indisponível neste ambiente.')
  }
  return cryptoApi
}

function subtleCrypto(): SubtleCrypto {
  return getCryptoApi().subtle
}

function randomBytes(length: number): Uint8Array {
  if (!Number.isInteger(length) || length <= 0 || length > 65536) {
    throw new Error('Tamanho inválido para bytes aleatórios.')
  }
  const out = new Uint8Array(length)
  getCryptoApi().getRandomValues(out)
  return out
}

function utf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text)
}

function utf8Decode(bytes: Uint8Array, errorMessage: string): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    throw new VaultTamperError(errorMessage)
  }
}

/** Copia bytes para um ArrayBuffer de tamanho exato (sem views sobre buffers maiores). */
function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const out = new ArrayBuffer(bytes.byteLength)
  new Uint8Array(out).set(bytes)
  return out
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  let total = 0
  for (const part of parts) total += part.byteLength
  const out = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.byteLength
  }
  return out
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

/**
 * Decodifica base64 estrito. Qualquer desvio (tipo, tamanho, alfabeto) vira
 * VaultTamperError: quem chama trata como dado público adulterado.
 */
function parseBase64(value: unknown, field: string): Uint8Array {
  const message = `Campo ${field} não está em base64 válido.`
  if (typeof value !== 'string' || value.length === 0 || value.length % 4 !== 0 || !BASE64_PATTERN.test(value)) {
    throw new VaultTamperError(message)
  }
  let binary: string
  try {
    binary = atob(value)
  } catch {
    throw new VaultTamperError(message)
  }
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i) & 0xff
  }
  return out
}

/** Aceita ArrayBuffer ou TypedArray/DataView e devolve uma cópia própria. */
function requireByteView(value: unknown, field: string): Uint8Array {
  if (ArrayBuffer.isView(value)) {
    const view = value as ArrayBufferView
    return new Uint8Array(new Uint8Array(view.buffer, view.byteOffset, view.byteLength))
  }
  if (Object.prototype.toString.call(value) === '[object ArrayBuffer]') {
    const source = new Uint8Array(value as ArrayBuffer)
    const out = new Uint8Array(source.byteLength)
    out.set(source)
    return out
  }
  throw new Error(`${field} deve ser um ArrayBuffer.`)
}

function assertIdentifier(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_IDENTIFIER_LENGTH) {
    throw new Error(`${field} inválido: informe um identificador não vazio.`)
  }
  return value
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function envelopeMagicBytes(): Uint8Array {
  return Uint8Array.from(ENVELOPE_MAGIC)
}

function checkConstantBytes(): Uint8Array {
  return utf8Bytes(CHECK_TEXT)
}

function documentAad(programId: string, patientId: string, docId: string): ArrayBuffer {
  return toArrayBuffer(utf8Bytes(`${programId}:${patientId}:${docId}`))
}

function manifestAad(programId: string, patientId: string): ArrayBuffer {
  return toArrayBuffer(utf8Bytes(`${programId}:${patientId}:manifest`))
}

function constantTimeEquals(a: Uint8Array, b: Uint8Array): boolean {
  if (a.byteLength !== b.byteLength) return false
  let diff = 0
  for (let i = 0; i < a.byteLength; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

// ---------------------------------------------------------------------------
// Código de recuperação (Crockford Base32)
// ---------------------------------------------------------------------------

/**
 * Normaliza o código digitado: uppercase, remove hífens/espaços e aplica o
 * mapeamento Crockford de leitura (I/L -> 1, O -> 0).
 */
export function normalizeRecoveryCode(code: string): string {
  if (typeof code !== 'string') return ''
  return code
    .toUpperCase()
    .replace(/[\s-]+/g, '')
    .replace(/[IL]/g, '1')
    .replace(/O/g, '0')
}

function formatRecoveryCode(code: string): string {
  const groups: string[] = []
  for (let i = 0; i < code.length; i += RECOVERY_CODE_GROUP_SIZE) {
    groups.push(code.slice(i, i + RECOVERY_CODE_GROUP_SIZE))
  }
  return groups.join('-')
}

/** Codifica 160 bits (20 bytes) em exatamente 32 caracteres Crockford Base32. */
function encodeRecoveryCode(entropy: Uint8Array): string {
  let out = ''
  let buffer = 0
  let bits = 0
  for (let i = 0; i < entropy.byteLength; i++) {
    buffer = (buffer << 8) | entropy[i]
    bits += 8
    while (bits >= 5) {
      bits -= 5
      out += CROCKFORD_ALPHABET[(buffer >>> bits) & 31]
    }
    buffer &= (1 << bits) - 1
  }
  if (bits > 0) {
    out += CROCKFORD_ALPHABET[(buffer << (5 - bits)) & 31]
  }
  return out
}

/** Valida e decodifica o código normalizado de volta para 20 bytes de entropia. */
function decodeRecoveryCode(normalized: string): Uint8Array {
  if (normalized.length !== RECOVERY_CODE_CHARS) {
    throw new VaultLockedError('Código de recuperação inválido.')
  }
  const out = new Uint8Array(RECOVERY_ENTROPY_BYTES)
  let buffer = 0
  let bits = 0
  let offset = 0
  for (let i = 0; i < normalized.length; i++) {
    const index = CROCKFORD_ALPHABET.indexOf(normalized[i])
    if (index < 0) {
      throw new VaultLockedError('Código de recuperação inválido.')
    }
    buffer = (buffer << 5) | index
    bits += 5
    if (bits >= 8) {
      bits -= 8
      out[offset] = (buffer >>> bits) & 0xff
      offset += 1
      buffer &= (1 << bits) - 1
    }
  }
  if (offset !== RECOVERY_ENTROPY_BYTES) {
    throw new VaultLockedError('Código de recuperação inválido.')
  }
  return out
}

/** Gera 20 bytes CSPRNG e devolve o código Crockford agrupado (XXXXX-...). */
export function generateRecoveryCode(): string {
  const entropy = randomBytes(RECOVERY_ENTROPY_BYTES)
  return formatRecoveryCode(encodeRecoveryCode(entropy))
}

// ---------------------------------------------------------------------------
// KDF / KEK
// ---------------------------------------------------------------------------

function assertPassphrase(passphrase: unknown): string {
  if (typeof passphrase !== 'string') {
    throw new Error('Passphrase do cofre inválida.')
  }
  const normalized = passphrase.normalize('NFC')
  if (normalized.length < MIN_PASSPHRASE_LENGTH) {
    throw new Error(`A passphrase do cofre precisa ter pelo menos ${MIN_PASSPHRASE_LENGTH} caracteres.`)
  }
  return normalized
}

async function deriveBitsFromSecret(secret: string, salt: Uint8Array, iterations: number): Promise<ArrayBuffer> {
  const baseKey = await subtleCrypto().importKey('raw', toArrayBuffer(utf8Bytes(secret)), 'PBKDF2', false, [
    'deriveBits',
  ])
  return subtleCrypto().deriveBits(
    { name: 'PBKDF2', salt: toArrayBuffer(salt), iterations, hash: 'SHA-256' },
    baseKey,
    256,
  )
}

async function importKekFromBits(bits: ArrayBuffer): Promise<CryptoKey> {
  return subtleCrypto().importKey('raw', bits, { name: 'AES-GCM' }, true, KEK_USAGES)
}

/** Importa a KEK como chave HKDF (um CryptoKey de PBKDF2 não serve como base de HKDF). */
async function importHkdfFromKek(kek: CryptoKey): Promise<CryptoKey> {
  let raw: ArrayBuffer
  try {
    raw = await subtleCrypto().exportKey('raw', kek)
  } catch {
    throw new Error('KEK inválida ou não exportável para derivação HKDF.')
  }
  return subtleCrypto().importKey('raw', raw, { name: 'HKDF' }, false, ['deriveBits'])
}

async function buildKekCheck(kek: CryptoKey): Promise<string> {
  const iv = randomBytes(GCM_IV_BYTES)
  const ciphertext = await subtleCrypto().encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    kek,
    toArrayBuffer(checkConstantBytes()),
  )
  return bytesToBase64(concatBytes([iv, new Uint8Array(ciphertext)]))
}

async function kekCheckMatches(kek: CryptoKey, kekCheck: Uint8Array): Promise<boolean> {
  const iv = kekCheck.subarray(0, GCM_IV_BYTES)
  const ciphertext = kekCheck.subarray(GCM_IV_BYTES)
  let plaintext: ArrayBuffer
  try {
    plaintext = await subtleCrypto().decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      kek,
      toArrayBuffer(ciphertext),
    )
  } catch {
    return false
  }
  return constantTimeEquals(new Uint8Array(plaintext), checkConstantBytes())
}

/** Deriva a chave de recuperação (KEK_rec) a partir do código normalizado. */
async function deriveRecoveryKek(recoveryCode: string, recoverySalt: Uint8Array): Promise<CryptoKey> {
  const normalized = normalizeRecoveryCode(recoveryCode)
  decodeRecoveryCode(normalized) // valida tamanho/alfabeto antes de gastar 600k iterações
  const bits = await deriveBitsFromSecret(normalized, recoverySalt, VAULT_KDF_ITERATIONS)
  return subtleCrypto().importKey('raw', bits, { name: 'AES-GCM' }, false, ['wrapKey', 'unwrapKey'])
}

/** KEK_rec faz `wrapKey` do KEK; blob = IV (12) || ciphertext (32 + 16). */
async function wrapKekWithRecoveryCode(
  kek: CryptoKey,
  recoveryCode: string,
  recoverySalt: Uint8Array,
): Promise<string> {
  const recoveryKek = await deriveRecoveryKek(recoveryCode, recoverySalt)
  const iv = randomBytes(GCM_IV_BYTES)
  const wrapped = await subtleCrypto().wrapKey(
    'raw',
    kek,
    recoveryKek,
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
  )
  return bytesToBase64(concatBytes([iv, new Uint8Array(wrapped)]))
}

interface ParsedVaultConfig {
  kdfSalt: Uint8Array
  kdfIterations: number
  recoverySalt: Uint8Array
  wrappedKekRecovery: Uint8Array
  kekCheck: Uint8Array
}

function parseVaultConfig(config: VaultConfig): ParsedVaultConfig {
  if (!isRecord(config)) {
    throw new VaultTamperError('Configuração do cofre inválida.')
  }
  if (config.kdfAlgorithm !== 'PBKDF2-SHA256') {
    throw new VaultTamperError('Algoritmo de KDF do cofre não suportado.')
  }
  if (config.schemaVersion !== 1) {
    throw new VaultTamperError('Versão de schema do cofre não suportada.')
  }
  const kdfIterations = config.kdfIterations
  if (
    typeof kdfIterations !== 'number' ||
    !Number.isInteger(kdfIterations) ||
    kdfIterations < 1 ||
    kdfIterations > MAX_KDF_ITERATIONS
  ) {
    throw new VaultTamperError('Iterações de KDF do cofre fora do intervalo permitido.')
  }
  const kdfSalt = parseBase64(config.kdfSaltB64, 'kdfSaltB64')
  if (kdfSalt.byteLength !== SALT_BYTES) {
    throw new VaultTamperError('Sal do KDF com tamanho inválido.')
  }
  const recoverySalt = parseBase64(config.recoverySaltB64, 'recoverySaltB64')
  if (recoverySalt.byteLength !== SALT_BYTES) {
    throw new VaultTamperError('Sal de recuperação com tamanho inválido.')
  }
  const wrappedKekRecovery = parseBase64(config.wrappedKekRecoveryB64, 'wrappedKekRecoveryB64')
  if (wrappedKekRecovery.byteLength !== WRAPPED_KEK_RECOVERY_BYTES) {
    throw new VaultTamperError('KEK embrulhada para recuperação com tamanho inválido.')
  }
  const kekCheck = parseBase64(config.kekCheckB64, 'kekCheckB64')
  if (kekCheck.byteLength !== GCM_IV_BYTES + checkConstantBytes().byteLength + GCM_TAG_BYTES) {
    throw new VaultTamperError('Verificador de passphrase com tamanho inválido.')
  }
  return { kdfSalt, kdfIterations, recoverySalt, wrappedKekRecovery, kekCheck }
}

// ---------------------------------------------------------------------------
// API pública: cofre
// ---------------------------------------------------------------------------

export async function createVault(passphrase: string): Promise<VaultSetupResult> {
  const normalizedPassphrase = assertPassphrase(passphrase)
  const kdfSalt = randomBytes(SALT_BYTES)
  const recoverySalt = randomBytes(SALT_BYTES)
  const recoveryCode = generateRecoveryCode()

  const kekBits = await deriveBitsFromSecret(normalizedPassphrase, kdfSalt, VAULT_KDF_ITERATIONS)
  const kek = await importKekFromBits(kekBits)
  const kekCheckB64 = await buildKekCheck(kek)
  const wrappedKekRecoveryB64 = await wrapKekWithRecoveryCode(kek, recoveryCode, recoverySalt)

  const config: VaultConfig = {
    kdfAlgorithm: 'PBKDF2-SHA256',
    kdfSaltB64: bytesToBase64(kdfSalt),
    kdfIterations: VAULT_KDF_ITERATIONS,
    recoverySaltB64: bytesToBase64(recoverySalt),
    wrappedKekRecoveryB64,
    kekCheckB64,
    schemaVersion: 1,
  }

  return { config, kek, recoveryCode }
}

export async function unlockVaultWithPassphrase(
  config: VaultConfig,
  passphrase: string,
): Promise<CryptoKey> {
  const parsed = parseVaultConfig(config)
  // Passphrase curta nunca pode ser a correta (createVault exige 12+): evita 600k iterações.
  if (typeof passphrase !== 'string' || passphrase.normalize('NFC').length < MIN_PASSPHRASE_LENGTH) {
    throw new VaultLockedError()
  }
  const kekBits = await deriveBitsFromSecret(passphrase.normalize('NFC'), parsed.kdfSalt, parsed.kdfIterations)
  const kek = await importKekFromBits(kekBits)
  if (!(await kekCheckMatches(kek, parsed.kekCheck))) {
    throw new VaultLockedError()
  }
  return kek
}

export async function unlockVaultWithRecoveryCode(
  config: VaultConfig,
  recoveryCode: string,
): Promise<CryptoKey> {
  const parsed = parseVaultConfig(config)
  const recoveryKek = await deriveRecoveryKek(recoveryCode, parsed.recoverySalt)
  const iv = parsed.wrappedKekRecovery.subarray(0, GCM_IV_BYTES)
  const wrapped = parsed.wrappedKekRecovery.subarray(GCM_IV_BYTES)

  let kek: CryptoKey
  try {
    kek = await subtleCrypto().unwrapKey(
      'raw',
      toArrayBuffer(wrapped),
      recoveryKek,
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      { name: 'AES-GCM', length: 256 },
      true,
      KEK_USAGES,
    )
  } catch {
    // Código errado não autentica o blob: falha de credencial, não de formato.
    throw new VaultLockedError()
  }

  if (!(await kekCheckMatches(kek, parsed.kekCheck))) {
    // O código abriu o blob, mas o verificador público não confere: config adulterada.
    throw new VaultTamperError('Verificador de passphrase do cofre não confere com a KEK recuperada.')
  }
  return kek
}

export async function derivePatientSubkey(
  kek: CryptoKey,
  programId: string,
  patientId: string,
): Promise<CryptoKey> {
  const program = assertIdentifier(programId, 'programId')
  const patient = assertIdentifier(patientId, 'patientId')
  const hkdfKey = await importHkdfFromKek(kek)
  const bits = await subtleCrypto().deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: toArrayBuffer(utf8Bytes(program)),
      info: toArrayBuffer(utf8Bytes(`patient:${patient}`)),
    },
    hkdfKey,
    256,
  )
  return subtleCrypto().importKey('raw', bits, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
}

// ---------------------------------------------------------------------------
// Documentos: envelope .braga.enc
// ---------------------------------------------------------------------------

interface ParsedEnvelope {
  dekIv: Uint8Array
  wrappedDek: Uint8Array
  fileIv: Uint8Array
  ciphertext: Uint8Array
}

function buildEnvelope(params: {
  dekIv: Uint8Array
  wrappedDek: Uint8Array
  fileIv: Uint8Array
  ciphertext: Uint8Array
}): ArrayBuffer {
  const total = ENVELOPE_PREFIX_BYTES + GCM_IV_BYTES + params.wrappedDek.byteLength + GCM_IV_BYTES + params.ciphertext.byteLength
  const out = new Uint8Array(total)
  out.set(envelopeMagicBytes(), 0)
  out[8] = ENVELOPE_VERSION
  out[9] = ENVELOPE_FLAGS
  new DataView(out.buffer).setUint16(10, params.wrappedDek.byteLength, false)
  let offset = ENVELOPE_PREFIX_BYTES
  out.set(params.dekIv, offset)
  offset += GCM_IV_BYTES
  out.set(params.wrappedDek, offset)
  offset += params.wrappedDek.byteLength
  out.set(params.fileIv, offset)
  offset += GCM_IV_BYTES
  out.set(params.ciphertext, offset)
  return toArrayBuffer(out)
}

function parseEnvelope(bytes: Uint8Array): ParsedEnvelope {
  if (bytes.byteLength < ENVELOPE_PREFIX_BYTES) {
    throw new VaultTamperError('Envelope .braga.enc truncado.')
  }
  const magic = envelopeMagicBytes()
  for (let i = 0; i < magic.byteLength; i++) {
    if (bytes[i] !== magic[i]) {
      throw new VaultTamperError('Magic do envelope .braga.enc inválido.')
    }
  }
  if (bytes[8] !== ENVELOPE_VERSION) {
    throw new VaultTamperError('Versão do envelope .braga.enc não suportada.')
  }
  if (bytes[9] !== ENVELOPE_FLAGS) {
    throw new VaultTamperError('Flags do envelope .braga.enc não suportadas.')
  }
  const wrappedDekLen = (bytes[10] << 8) | bytes[11]
  if (wrappedDekLen < GCM_TAG_BYTES || wrappedDekLen > MAX_WRAPPED_DEK_BYTES) {
    throw new VaultTamperError('Tamanho da DEK embrulhada inválido.')
  }

  const dekIvOffset = ENVELOPE_PREFIX_BYTES
  const wrappedDekOffset = dekIvOffset + GCM_IV_BYTES
  const fileIvOffset = wrappedDekOffset + wrappedDekLen
  const ciphertextOffset = fileIvOffset + GCM_IV_BYTES

  if (ciphertextOffset + GCM_TAG_BYTES > bytes.byteLength) {
    throw new VaultTamperError('Envelope .braga.enc truncado.')
  }

  return {
    dekIv: bytes.subarray(dekIvOffset, wrappedDekOffset),
    wrappedDek: bytes.subarray(wrappedDekOffset, fileIvOffset),
    fileIv: bytes.subarray(fileIvOffset, ciphertextOffset),
    ciphertext: bytes.subarray(ciphertextOffset),
  }
}

export async function encryptVaultDocument(params: {
  kek: CryptoKey
  programId: string
  patientId: string
  docId: string
  plaintext: ArrayBuffer
}): Promise<ArrayBuffer> {
  if (!isRecord(params)) throw new Error('Parâmetros inválidos para cifrar documento.')
  const programId = assertIdentifier(params.programId, 'programId')
  const patientId = assertIdentifier(params.patientId, 'patientId')
  const docId = assertIdentifier(params.docId, 'docId')
  const plaintext = requireByteView(params.plaintext, 'plaintext')

  const aad = documentAad(programId, patientId, docId)
  const subkey = await derivePatientSubkey(params.kek, programId, patientId)

  // DEK aleatória por arquivo: dois envelopes do mesmo plaintext nunca coincidem.
  const dekRaw = randomBytes(AES_KEY_BYTES)
  const dek = await subtleCrypto().importKey('raw', toArrayBuffer(dekRaw), { name: 'AES-GCM' }, false, [
    'encrypt',
  ])
  const dekIv = randomBytes(GCM_IV_BYTES)
  const fileIv = randomBytes(GCM_IV_BYTES)

  const wrappedDek = new Uint8Array(
    await subtleCrypto().encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(dekIv), additionalData: aad },
      subkey,
      toArrayBuffer(dekRaw),
    ),
  )
  if (wrappedDek.byteLength > MAX_WRAPPED_DEK_BYTES) {
    throw new Error('DEK embrulhada excede o limite do envelope.')
  }

  const ciphertext = new Uint8Array(
    await subtleCrypto().encrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(fileIv), additionalData: aad },
      dek,
      toArrayBuffer(plaintext),
    ),
  )

  return buildEnvelope({ dekIv, wrappedDek, fileIv, ciphertext })
}

export async function decryptVaultDocument(params: {
  kek: CryptoKey
  programId: string
  patientId: string
  docId: string
  envelope: ArrayBuffer
}): Promise<ArrayBuffer> {
  if (!isRecord(params)) throw new Error('Parâmetros inválidos para decifrar documento.')
  const programId = assertIdentifier(params.programId, 'programId')
  const patientId = assertIdentifier(params.patientId, 'patientId')
  const docId = assertIdentifier(params.docId, 'docId')
  const bytes = requireByteView(params.envelope, 'envelope')
  const parsed = parseEnvelope(bytes)

  const aad = documentAad(programId, patientId, docId)
  const subkey = await derivePatientSubkey(params.kek, programId, patientId)

  let dekRaw: ArrayBuffer
  try {
    dekRaw = await subtleCrypto().decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(parsed.dekIv), additionalData: aad },
      subkey,
      toArrayBuffer(parsed.wrappedDek),
    )
  } catch {
    throw new VaultTamperError('Envelope .braga.enc adulterado: DEK não pôde ser aberta.')
  }
  if (dekRaw.byteLength !== AES_KEY_BYTES) {
    throw new VaultTamperError('Envelope .braga.enc adulterado: tamanho de DEK inválido.')
  }

  const dek = await subtleCrypto().importKey('raw', dekRaw, { name: 'AES-GCM' }, false, ['decrypt'])
  let plaintext: ArrayBuffer
  try {
    plaintext = await subtleCrypto().decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(parsed.fileIv), additionalData: aad },
      dek,
      toArrayBuffer(parsed.ciphertext),
    )
  } catch {
    throw new VaultTamperError('Envelope .braga.enc adulterado: conteúdo não autentica.')
  }
  return toArrayBuffer(new Uint8Array(plaintext))
}

// ---------------------------------------------------------------------------
// Manifest criptografado (manifest.enc.json)
// ---------------------------------------------------------------------------

type ManifestErrorFactory = (message: string) => Error

function parseVaultManifestEntry(value: unknown, makeError: ManifestErrorFactory): VaultManifestEntry {
  if (!isRecord(value)) throw makeError('Entrada do manifest do cofre inválida.')
  const docId = value.docId
  if (typeof docId !== 'string' || docId.length === 0 || docId.length > MAX_IDENTIFIER_LENGTH) {
    throw makeError('Entrada do manifest com docId inválido.')
  }
  const docKind = value.docKind
  if (typeof docKind !== 'string' || docKind.length === 0 || docKind.length > 64) {
    throw makeError('Entrada do manifest com docKind inválido.')
  }
  const friendlyName = value.friendlyName
  if (typeof friendlyName !== 'string' || friendlyName.length > 512) {
    throw makeError('Entrada do manifest com friendlyName inválido.')
  }
  const fileSizeBytes = value.fileSizeBytes
  if (
    typeof fileSizeBytes !== 'number' ||
    !Number.isSafeInteger(fileSizeBytes) ||
    fileSizeBytes < 0
  ) {
    throw makeError('Entrada do manifest com fileSizeBytes inválido.')
  }
  const ciphertextSha256Hex = value.ciphertextSha256Hex
  if (typeof ciphertextSha256Hex !== 'string' || !SHA256_HEX_PATTERN.test(ciphertextSha256Hex)) {
    throw makeError('Entrada do manifest com ciphertextSha256Hex inválido.')
  }
  const savedAtISO = value.savedAtISO
  if (typeof savedAtISO !== 'string' || savedAtISO.length > 64 || Number.isNaN(Date.parse(savedAtISO))) {
    throw makeError('Entrada do manifest com savedAtISO inválido.')
  }
  return { docId, docKind, friendlyName, fileSizeBytes, ciphertextSha256Hex, savedAtISO }
}

function parseVaultManifest(
  value: unknown,
  makeError: ManifestErrorFactory = (message) => new VaultTamperError(message),
): VaultManifest {
  if (!isRecord(value)) throw makeError('Manifest do cofre inválido.')
  if (value.schemaVersion !== 1) throw makeError('Versão de schema do manifest não suportada.')
  if (!Array.isArray(value.entries)) throw makeError('Manifest do cofre sem lista de entradas.')
  return { schemaVersion: 1, entries: value.entries.map((entry) => parseVaultManifestEntry(entry, makeError)) }
}

export async function encryptManifest(params: {
  kek: CryptoKey
  programId: string
  patientId: string
  manifest: VaultManifest
}): Promise<Uint8Array> {
  if (!isRecord(params)) throw new Error('Parâmetros inválidos para cifrar manifest.')
  const programId = assertIdentifier(params.programId, 'programId')
  const patientId = assertIdentifier(params.patientId, 'patientId')
  const manifest = parseVaultManifest(
    params.manifest,
    (message) => new Error(`${message} Corrija o manifest antes de cifrá-lo.`),
  )

  const subkey = await derivePatientSubkey(params.kek, programId, patientId)
  const iv = randomBytes(GCM_IV_BYTES)
  const ciphertext = await subtleCrypto().encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: manifestAad(programId, patientId) },
    subkey,
    toArrayBuffer(utf8Bytes(JSON.stringify(manifest))),
  )

  return utf8Bytes(
    JSON.stringify({
      v: MANIFEST_ENVELOPE_VERSION,
      iv: bytesToBase64(iv),
      ct: bytesToBase64(new Uint8Array(ciphertext)),
    }),
  )
}

export async function decryptManifest(params: {
  kek: CryptoKey
  programId: string
  patientId: string
  payload: ArrayBuffer | Uint8Array
}): Promise<VaultManifest> {
  if (!isRecord(params)) throw new Error('Parâmetros inválidos para decifrar manifest.')
  const programId = assertIdentifier(params.programId, 'programId')
  const patientId = assertIdentifier(params.patientId, 'patientId')
  const payload = requireByteView(params.payload, 'payload')

  const wrapperText = utf8Decode(payload, 'Manifest do cofre não é UTF-8 válido.')
  let wrapper: unknown
  try {
    wrapper = JSON.parse(wrapperText)
  } catch {
    throw new VaultTamperError('Manifest do cofre não é JSON válido.')
  }
  if (!isRecord(wrapper)) throw new VaultTamperError('Manifest do cofre inválido.')
  if (wrapper.v !== MANIFEST_ENVELOPE_VERSION) {
    throw new VaultTamperError('Versão do envelope de manifest não suportada.')
  }
  const iv = parseBase64(wrapper.iv, 'manifest.iv')
  if (iv.byteLength !== GCM_IV_BYTES) {
    throw new VaultTamperError('IV do manifest com tamanho inválido.')
  }
  const ciphertext = parseBase64(wrapper.ct, 'manifest.ct')
  if (ciphertext.byteLength <= GCM_TAG_BYTES) {
    throw new VaultTamperError('Ciphertext do manifest com tamanho inválido.')
  }

  const subkey = await derivePatientSubkey(params.kek, programId, patientId)
  let plaintext: ArrayBuffer
  try {
    plaintext = await subtleCrypto().decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv), additionalData: manifestAad(programId, patientId) },
      subkey,
      toArrayBuffer(ciphertext),
    )
  } catch {
    throw new VaultTamperError('Manifest do cofre adulterado: conteúdo não autentica.')
  }

  const manifestText = utf8Decode(new Uint8Array(plaintext), 'Manifest do cofre não é UTF-8 válido.')
  let manifest: unknown
  try {
    manifest = JSON.parse(manifestText)
  } catch {
    throw new VaultTamperError('Manifest do cofre não é JSON válido.')
  }
  return parseVaultManifest(manifest)
}

// ---------------------------------------------------------------------------
// Hash
// ---------------------------------------------------------------------------

export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const bytes = requireByteView(data, 'data')
  const digest = new Uint8Array(await subtleCrypto().digest('SHA-256', toArrayBuffer(bytes)))
  let hex = ''
  for (let i = 0; i < digest.byteLength; i++) {
    hex += digest[i].toString(16).padStart(2, '0')
  }
  return hex
}
