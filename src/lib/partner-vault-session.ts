'use client'

/**
 * Estado client-side do cofre Zero-Knowledge + conveniências de alto nível.
 *
 * A KEK desbloqueada vive SOMENTE neste módulo (memória do processo do
 * navegador): nunca vai para localStorage/sessionStorage/cookie, nunca é
 * enviada ao servidor e some ao recarregar a página (exige desbloquear de
 * novo). O servidor/BFF/gateway só transporta `VaultConfig` e ciphertext.
 *
 * Este módulo é a cola entre o painel, a criptografia (`partner-vault-e2ee`)
 * e as rotas do BFF de storage. Nada aqui importa código server-side.
 */

import {
  decryptManifest,
  decryptVaultDocument,
  encryptManifest,
  encryptVaultDocument,
  sha256Hex,
  type VaultConfig,
  type VaultManifest,
  type VaultManifestEntry,
} from '@/lib/partner-vault-e2ee'
import { partnerApiFetch } from '@/lib/partner-client'

/** Nome fixo do manifesto cifrado dentro da pasta do paciente. */
export const VAULT_MANIFEST_FILE_NAME = 'manifest.enc.json'

/** Identificador reservado usado no upload do manifesto. */
const MANIFEST_DOC_ID = 'manifest'

export type VaultUnlockMethod = 'passphrase' | 'recovery'

export interface UnlockedVault {
  kek: CryptoKey
  config: VaultConfig
  method: VaultUnlockMethod
  unlockedAt: number
}

/** Erro de uso quando a KEK não está em memória (cofre bloqueado). */
export class VaultSessionLockedError extends Error {
  constructor(
    message = 'Cofre bloqueado. Desbloqueie o cofre nesta sessão do navegador para continuar.',
  ) {
    super(message)
    this.name = 'VaultSessionLockedError'
  }
}

let unlockedVault: UnlockedVault | null = null

/** Guarda a KEK desbloqueada em memória (nunca em storage persistente). */
export function setUnlockedVault(state: UnlockedVault): void {
  unlockedVault = state
}

/** Estado do cofre desbloqueado, ou `null` quando bloqueado. */
export function getUnlockedVault(): UnlockedVault | null {
  return unlockedVault
}

export function isVaultUnlocked(): boolean {
  return unlockedVault !== null
}

/** Descarta a KEK da memória (bloquear/recarregar exigem desbloquear de novo). */
export function clearVaultSession(): void {
  unlockedVault = null
}

/** Devolve a KEK em memória ou lança erro claro. */
export function requireVaultKek(): CryptoKey {
  if (!unlockedVault) throw new VaultSessionLockedError()
  return unlockedVault.kek
}

// ---------------------------------------------------------------------------
// Base64 <-> bytes (envelopes são binários; a API do BFF usa base64)
// ---------------------------------------------------------------------------

export function bytesToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize))
  }
  return btoa(binary)
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}

// ---------------------------------------------------------------------------
// Configuração do cofre (proxy do gateway)
// ---------------------------------------------------------------------------

/** Lê a configuração do cofre; `null` quando ainda não foi criado. */
export async function getVaultConfig(): Promise<VaultConfig | null> {
  const data = await partnerApiFetch<{ vault: VaultConfig | null }>('/api/parceiro/vault')
  return data.vault ?? null
}

/** Publica/atualiza a configuração pública do cofre (sem segredos). */
export async function saveVaultConfig(config: VaultConfig): Promise<VaultConfig> {
  const data = await partnerApiFetch<{ vault: VaultConfig | null }>('/api/parceiro/vault', {
    method: 'PUT',
    body: JSON.stringify(config),
  })
  return data.vault ?? config
}

// ---------------------------------------------------------------------------
// Manifesto cifrado
// ---------------------------------------------------------------------------

export interface PatientDriveResponse {
  folderId: string
  files: Array<{ fileId: string; name: string; sizeBytes: number; modifiedAt: string | null }>
  manifestEnvelopeB64: string | null
}

/** Lista metadados da pasta do paciente (nunca plaintext). */
export async function getPatientDrive(patientId: string): Promise<PatientDriveResponse> {
  return partnerApiFetch<PatientDriveResponse>(
    `/api/parceiro/storage/docs/${encodeURIComponent(patientId)}`,
  )
}

/** Baixa e decifra o manifesto do paciente; `null` se ainda não existe. */
export async function loadVaultManifest(input: {
  programId: string
  patientId: string
  drive?: PatientDriveResponse
}): Promise<{ manifest: VaultManifest | null; drive: PatientDriveResponse }> {
  const kek = requireVaultKek()
  const drive = input.drive ?? (await getPatientDrive(input.patientId))
  if (!drive.manifestEnvelopeB64) return { manifest: null, drive }

  const payload = base64ToBytes(drive.manifestEnvelopeB64)
  const manifest = await decryptManifest({
    kek,
    programId: input.programId,
    patientId: input.patientId,
    payload,
  })
  return { manifest, drive }
}

/** Re-cifra e sobe o manifesto do paciente (só ciphertext chega ao servidor). */
export async function saveVaultManifest(input: {
  programId: string
  patientId: string
  manifest: VaultManifest
}): Promise<VaultManifest> {
  const kek = requireVaultKek()
  const manifestBytes = await encryptManifest({
    kek,
    programId: input.programId,
    patientId: input.patientId,
    manifest: input.manifest,
  })
  await partnerApiFetch(`/api/parceiro/storage/docs/${encodeURIComponent(input.patientId)}`, {
    method: 'POST',
    body: JSON.stringify({
      docId: MANIFEST_DOC_ID,
      fileName: VAULT_MANIFEST_FILE_NAME,
      envelopeB64: bytesToBase64(manifestBytes),
    }),
  })
  return input.manifest
}

function upsertEntry(
  manifest: VaultManifest,
  entry: VaultManifestEntry,
): VaultManifest {
  const entries = manifest.entries.filter((item) => item.docId !== entry.docId)
  return { ...manifest, schemaVersion: 1, entries: [...entries, entry] }
}

// ---------------------------------------------------------------------------
// Operações de alto nível (usadas pelo painel)
// ---------------------------------------------------------------------------

export interface SaveToVaultInput {
  programId: string
  patientId: string
  docId: string
  docKind: string
  friendlyName?: string
  /** Plaintext decifrado localmente (nunca sai do navegador). */
  plaintext: ArrayBuffer
}

export interface SaveToVaultResult {
  fileId: string
  name: string
  entry: VaultManifestEntry
  manifest: VaultManifest
  folderId: string
}

/**
 * Cifra o documento no navegador, sobe o envelope `.braga.enc` ao Drive e
 * atualiza o manifesto cifrado do paciente. Nenhum plaintext é transmitido.
 */
export async function saveToVault(input: SaveToVaultInput): Promise<SaveToVaultResult> {
  const kek = requireVaultKek()

  const envelope = await encryptVaultDocument({
    kek,
    programId: input.programId,
    patientId: input.patientId,
    docId: input.docId,
    plaintext: input.plaintext,
  })

  const folder = await partnerApiFetch<{ fileId: string; name: string }>(
    `/api/parceiro/storage/docs/${encodeURIComponent(input.patientId)}`,
    {
      method: 'POST',
      body: JSON.stringify({
        docId: input.docId,
        fileName: input.friendlyName || '',
        envelopeB64: bytesToBase64(envelope),
      }),
    },
  )

  const { manifest, drive } = await loadVaultManifest({
    programId: input.programId,
    patientId: input.patientId,
  })

  const entry: VaultManifestEntry = {
    docId: input.docId,
    docKind: input.docKind,
    friendlyName: input.friendlyName || '',
    fileSizeBytes: envelope.byteLength,
    ciphertextSha256Hex: await sha256Hex(envelope),
    savedAtISO: new Date().toISOString(),
  }

  const updated = await saveVaultManifest({
    programId: input.programId,
    patientId: input.patientId,
    manifest: upsertEntry(manifest ?? { schemaVersion: 1, entries: [] }, entry),
  })

  return {
    fileId: folder.fileId,
    name: folder.name,
    entry,
    manifest: updated,
    folderId: drive.folderId,
  }
}

/** Baixa o envelope do Drive e decifra localmente; devolve o plaintext. */
export async function downloadFromVault(input: {
  programId: string
  patientId: string
  docId: string
}): Promise<ArrayBuffer> {
  const kek = requireVaultKek()
  const response = await fetch(
    `/api/parceiro/storage/docs/${encodeURIComponent(input.patientId)}/${encodeURIComponent(input.docId)}`,
    { credentials: 'same-origin', cache: 'no-store' },
  )
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { detail?: unknown } | null
    const detail =
      data && typeof data.detail === 'string' ? data.detail : `Erro ${response.status}`
    throw new Error(detail)
  }
  const envelope = await response.arrayBuffer()
  return decryptVaultDocument({
    kek,
    programId: input.programId,
    patientId: input.patientId,
    docId: input.docId,
    envelope,
  })
}

/**
 * Remove o documento do Drive e a entrada correspondente do manifesto.
 * Devolve o manifesto atualizado; `null` se ele já não existia.
 */
export async function deleteFromVault(input: {
  programId: string
  patientId: string
  docId: string
}): Promise<VaultManifest | null> {
  await partnerApiFetch(
    `/api/parceiro/storage/docs/${encodeURIComponent(input.patientId)}/${encodeURIComponent(input.docId)}`,
    { method: 'DELETE' },
  )

  const { manifest } = await loadVaultManifest({
    programId: input.programId,
    patientId: input.patientId,
  })
  if (!manifest) return null

  const entries = manifest.entries.filter((entry) => entry.docId !== input.docId)
  if (entries.length === manifest.entries.length) return manifest

  return saveVaultManifest({
    programId: input.programId,
    patientId: input.patientId,
    manifest: { ...manifest, entries },
  })
}
