/**
 * Provider BYOS (Bring Your Own Storage) do portal do parceiro.
 *
 * O navegador é o único que criptografa/descriptografa conteúdo de
 * documentos. Este módulo transporta somente *envelopes cifrados*
 * (`.braga.enc`) e o manifesto cifrado (`manifest.enc.json`) para o
 * armazenamento escolhido pela clínica — hoje, Google Drive via OAuth 2.0
 * com o escopo mínimo `drive.file`.
 *
 * Regras de segurança deste arquivo:
 * - NUNCA loga access token/refresh token, nem os inclui em mensagens de erro.
 * - Só aceita identificadores com `[A-Za-z0-9_-]` (anti-SSRF em fileId/folderId).
 * - Todo request usa `AbortSignal.timeout` para não pendurar o handler.
 * - `fetchImpl` é injetável para testes; em produção usa o `fetch` global.
 *
 * Este arquivo é server-side only: não importe em componentes client.
 */

/** Prefixo das pastas por paciente criadas sob a pasta raiz da clínica. */
export const PATIENT_FOLDER_PREFIX = 'paciente-'

/** Nome fixo do manifesto cifrado mantido dentro da pasta do paciente. */
export const MANIFEST_FILE_NAME = 'manifest.enc.json'

/** Sufixo do envelope cifrado de cada documento. */
export const DOC_FILE_SUFFIX = '.braga.enc'

/** Nome padrão da pasta raiz criada no Drive da clínica. */
export const DEFAULT_ROOT_FOLDER_NAME = 'BragaSaude-Documentos'

const DRIVE_API_BASE = 'https://www.googleapis.com/drive/v3'
const DRIVE_UPLOAD_BASE = 'https://www.googleapis.com/upload/drive/v3'
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder'
const BINARY_MIME_TYPE = 'application/octet-stream'

const PATIENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/
const DRIVE_ID_PATTERN = /^[A-Za-z0-9_-]+$/
const FILE_NAME_PATTERN = /^[A-Za-z0-9._-]{1,200}$/

const DEFAULT_TIMEOUT_MS = 15_000
const TRANSFER_TIMEOUT_MS = 30_000

export type StorageProviderName = 'GOOGLE_DRIVE'

/** Arquivo já existente no armazenamento do parceiro (somente metadados). */
export interface StorageFile {
  fileId: string
  name: string
  sizeBytes: number
  modifiedAt: string | null
}

/** Pasta do paciente dentro do armazenamento do parceiro. */
export interface StorageFolder {
  folderId: string
  name: string
}

/**
 * Contrato mínimo de armazenamento suportado pelo portal.
 * Qualquer provider novo (ex.: OneDrive) implementa esta interface.
 */
export interface StorageProvider {
  readonly provider: StorageProviderName
  /** Garante (cria se preciso) a pasta `paciente-<patientId>` sob a raiz. */
  ensurePatientFolder(patientId: string): Promise<StorageFolder>
  /** Sobe um envelope cifrado e devolve os metadados do arquivo criado. */
  uploadEncryptedDoc(
    folderId: string,
    fileName: string,
    bytes: Uint8Array | ArrayBuffer,
  ): Promise<StorageFile>
  /**
   * Substitui o conteúdo de um arquivo existente (upload de mídia).
   * Evita duplicatas de nome no Drive quando o mesmo documento/manifesto é
   * gravado novamente.
   */
  replaceEncryptedDoc(fileId: string, bytes: Uint8Array | ArrayBuffer): Promise<void>
  /** Lista os arquivos (não lixeira) da pasta do paciente. */
  listPatientDocs(folderId: string): Promise<StorageFile[]>
  /** Baixa o envelope cifrado cru (nunca há decifração no servidor). */
  downloadEncryptedDoc(fileId: string): Promise<ArrayBuffer>
  /** Remove um envelope cifrado da pasta do paciente. */
  deleteEncryptedDoc(fileId: string): Promise<void>
}

export type StorageProviderErrorCode =
  | 'invalid_identifier'
  | 'invalid_request'
  | 'not_found'
  | 'unauthorized'
  | 'rate_limited'
  | 'upstream_error'
  | 'invalid_response'

/** Erro tipado do provider — sempre com status HTTP e código estável. */
export class StorageProviderError extends Error {
  readonly code: StorageProviderErrorCode
  readonly status: number

  constructor(status: number, message: string, code: StorageProviderErrorCode) {
    super(message)
    this.name = 'StorageProviderError'
    this.status = status
    this.code = code
  }
}

/** Identificador recusado antes de qualquer chamada de rede (anti-SSRF). */
export class InvalidStorageIdentifierError extends StorageProviderError {
  constructor(message = 'Identificador inválido para o armazenamento.') {
    super(422, message, 'invalid_identifier')
    this.name = 'InvalidStorageIdentifierError'
  }
}

export interface GoogleDriveStorageOptions {
  accessToken: string
  rootFolderId: string
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

export interface EnsureRootFolderOptions {
  accessToken: string
  folderName?: string
  fetchImpl?: typeof fetch
  timeoutMs?: number
}

interface DriveRequestContext {
  accessToken: string
  fetchImpl: typeof fetch
  timeoutMs: number
}

type DriveResponseKind = 'json' | 'bytes' | 'void'

/** Sentinela para diferenciar JSON inválido de um JSON `null` legítimo. */
const INVALID_JSON_SENTINEL = Symbol('invalid-json')

/** Init interno do Drive com headers sempre em Record (facilita spread). */
interface DriveRequestInit {
  method?: string
  headers?: Record<string, string>
  body?: BodyInit
  /** `error` por padrão; o download de mídia pode exigir `follow`. */
  redirect?: RequestRedirect
}

function assertPatientId(patientId: string): void {
  if (!PATIENT_ID_PATTERN.test(patientId)) {
    throw new InvalidStorageIdentifierError('Identificador de paciente inválido.')
  }
}

function assertDriveId(value: string, label: string): void {
  if (!DRIVE_ID_PATTERN.test(value)) {
    throw new InvalidStorageIdentifierError(`Identificador de ${label} inválido.`)
  }
}

function assertFileName(fileName: string): void {
  if (!FILE_NAME_PATTERN.test(fileName) || fileName === '.' || fileName === '..') {
    throw new InvalidStorageIdentifierError('Nome de arquivo inválido para o armazenamento.')
  }
}

function patientFolderName(patientId: string): string {
  return `${PATIENT_FOLDER_PREFIX}${patientId}`
}

/** Aspas simples em query do Drive precisam de escape com barra invertida. */
function escapeDriveQuery(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
}

function toUint8Array(bytes: Uint8Array | ArrayBuffer): Uint8Array {
  return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
}

function bytesToBase64(bytes: Uint8Array): string {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64')
}

function randomHex(byteLength: number): string {
  const buffer = new Uint8Array(byteLength)
  globalThis.crypto.getRandomValues(buffer)
  return Array.from(buffer, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function parseSize(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value ?? ''), 10)
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
}

function parseModifiedAt(value: unknown): string | null {
  return typeof value === 'string' && value.length > 0 && value.length <= 64 ? value : null
}

function toStorageFile(raw: unknown): StorageFile | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const fileId = typeof record.id === 'string' ? record.id : ''
  if (!DRIVE_ID_PATTERN.test(fileId)) return null
  const name = typeof record.name === 'string' ? record.name : fileId
  return {
    fileId,
    name,
    sizeBytes: parseSize(record.size),
    modifiedAt: parseModifiedAt(record.modifiedTime),
  }
}

/**
 * Executa uma chamada autenticada ao Drive e traduz falhas em erros tipados.
 * A mensagem de erro nunca inclui o token nem o corpo completo do upstream.
 */
async function driveRequest(
  ctx: DriveRequestContext,
  url: string,
  init: DriveRequestInit,
  kind: DriveResponseKind,
  timeoutMs: number,
): Promise<unknown> {
  const response = await ctx
    .fetchImpl(url, {
      ...init,
      cache: 'no-store',
      redirect: init.redirect ?? 'error',
      headers: {
        Authorization: `Bearer ${ctx.accessToken}`,
        ...(init.headers || {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    })
    .catch(() => null)
  if (!response) {
    // Timeout/rede: não ecoamos detalhes do runtime (nem o token) ao cliente.
    throw new StorageProviderError(502, 'Falha de comunicação com o Google Drive.', 'upstream_error')
  }

  if (!response.ok) {
    // Corpo de erro do Google é descartado de propósito: pode conter detalhes
    // internos e não agrega valor para o operador do portal.
    void response.arrayBuffer().catch(() => undefined)
    if (response.status === 401 || response.status === 403) {
      throw new StorageProviderError(
        401,
        'Acesso ao Google Drive expirado ou negado. Reconecte o Google Drive.',
        'unauthorized',
      )
    }
    if (response.status === 404) {
      throw new StorageProviderError(404, 'Arquivo não encontrado no Google Drive.', 'not_found')
    }
    if (response.status === 429) {
      throw new StorageProviderError(
        429,
        'Google Drive limitou as requisições. Tente novamente em instantes.',
        'rate_limited',
      )
    }
    throw new StorageProviderError(
      response.status >= 500 ? 502 : response.status,
      `Falha no Google Drive (${response.status}).`,
      'upstream_error',
    )
  }

  if (kind === 'void') return null
  if (kind === 'bytes') return response.arrayBuffer()

  const data: unknown = await response
    .json()
    .catch(() => INVALID_JSON_SENTINEL)
  if (data === INVALID_JSON_SENTINEL) {
    throw new StorageProviderError(502, 'Resposta inválida do Google Drive.', 'invalid_response')
  }
  return data
}

async function listFiles(
  ctx: DriveRequestContext,
  query: string,
  fields = 'files(id,name,size,modifiedTime,trashed)',
): Promise<Array<Record<string, unknown>>> {
  const collected: Array<Record<string, unknown>> = []
  let pageToken: string | undefined

  for (let page = 0; page < 20; page += 1) {
    const params = new URLSearchParams({
      q: query,
      // `nextPageToken` é necessário já na 1ª página para não truncar a lista.
      fields: `${fields},nextPageToken`,
      pageSize: '1000',
      spaces: 'drive',
    })
    if (pageToken) params.set('pageToken', pageToken)
    const data = (await driveRequest(
      ctx,
      `${DRIVE_API_BASE}/files?${params.toString()}`,
      { method: 'GET' },
      'json',
      ctx.timeoutMs,
    )) as { files?: unknown; nextPageToken?: unknown }
    if (!data || typeof data !== 'object' || !Array.isArray(data.files)) {
      throw new StorageProviderError(502, 'Resposta inválida do Google Drive.', 'invalid_response')
    }
    for (const item of data.files) {
      if (item && typeof item === 'object') collected.push(item as Record<string, unknown>)
    }
    if (typeof data.nextPageToken !== 'string' || data.nextPageToken.length === 0) break
    pageToken = data.nextPageToken
  }

  return collected
}

async function createFolder(
  ctx: DriveRequestContext,
  name: string,
  parents: string[] | undefined,
): Promise<StorageFolder> {
  const body: Record<string, unknown> = { name, mimeType: FOLDER_MIME_TYPE }
  if (parents && parents.length > 0) body.parents = parents
  const data = (await driveRequest(
    ctx,
    `${DRIVE_API_BASE}/files?fields=id,name`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(body),
    },
    'json',
    ctx.timeoutMs,
  )) as { id?: unknown; name?: unknown }
  if (!data || typeof data.id !== 'string' || !DRIVE_ID_PATTERN.test(data.id)) {
    throw new StorageProviderError(502, 'Resposta inválida ao criar pasta no Google Drive.', 'invalid_response')
  }
  return {
    folderId: data.id,
    name: typeof data.name === 'string' ? data.name : name,
  }
}

/** Pasta de paciente: reutiliza a existente ou cria uma nova sob a raiz. */
async function findOrCreatePatientFolder(
  ctx: DriveRequestContext,
  rootFolderId: string,
  patientId: string,
): Promise<StorageFolder> {
  assertPatientId(patientId)
  assertDriveId(rootFolderId, 'pasta raiz')
  const name = patientFolderName(patientId)
  const query = [
    `'${escapeDriveQuery(rootFolderId)}' in parents`,
    `name='${escapeDriveQuery(name)}'`,
    `mimeType='${FOLDER_MIME_TYPE}'`,
    'trashed=false',
  ].join(' and ')

  const files = await listFiles(ctx, query, 'files(id,name,trashed)')
  for (const file of files) {
    if (file.trashed === true) continue
    const folder = toStorageFile(file)
    if (folder) return { folderId: folder.fileId, name: folder.name }
  }

  return createFolder(ctx, name, [rootFolderId])
}

/** Pasta raiz da clínica (`BragaSaude-Documentos`), criada se ainda não existir. */
export async function ensureRootFolder(
  options: EnsureRootFolderOptions,
): Promise<StorageFolder> {
  const name = options.folderName?.trim() || DEFAULT_ROOT_FOLDER_NAME
  assertFileName(name)
  const ctx: DriveRequestContext = {
    accessToken: options.accessToken,
    fetchImpl: options.fetchImpl ?? fetch,
    timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
  }

  const query = [
    `name='${escapeDriveQuery(name)}'`,
    `mimeType='${FOLDER_MIME_TYPE}'`,
    "'root' in parents",
    'trashed=false',
  ].join(' and ')

  const files = await listFiles(ctx, query, 'files(id,name,trashed)')
  for (const file of files) {
    if (file.trashed === true) continue
    const folder = toStorageFile(file)
    if (folder) return { folderId: folder.fileId, name: folder.name }
  }

  // Sem `parents`: o Drive cria diretamente na raiz do "Meu Drive".
  return createFolder(ctx, name, undefined)
}

function buildMultipartBody(
  metadata: Record<string, unknown>,
  bytes: Uint8Array,
  boundary: string,
): Uint8Array {
  const encoder = new TextEncoder()
  const head = encoder.encode(
    `--${boundary}\r\n` +
      'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${BINARY_MIME_TYPE}\r\n\r\n`,
  )
  const tail = encoder.encode(`\r\n--${boundary}--\r\n`)
  const body = new Uint8Array(head.byteLength + bytes.byteLength + tail.byteLength)
  body.set(head, 0)
  body.set(bytes, head.byteLength)
  body.set(tail, head.byteLength + bytes.byteLength)
  return body
}

/**
 * Provider Google Drive (OAuth 2.0, escopo `drive.file`).
 *
 * Recebe o access token já válido — a renovação fica em `partner-storage.ts`
 * (server-side), nunca no navegador.
 */
export class GoogleDriveStorageProvider implements StorageProvider {
  readonly provider: StorageProviderName = 'GOOGLE_DRIVE'
  private readonly ctx: DriveRequestContext
  private readonly rootFolderId: string

  constructor(options: GoogleDriveStorageOptions) {
    this.ctx = {
      accessToken: options.accessToken,
      fetchImpl: options.fetchImpl ?? fetch,
      timeoutMs: options.timeoutMs ?? DEFAULT_TIMEOUT_MS,
    }
    this.rootFolderId = options.rootFolderId
  }

  async ensurePatientFolder(patientId: string): Promise<StorageFolder> {
    return findOrCreatePatientFolder(this.ctx, this.rootFolderId, patientId)
  }

  async uploadEncryptedDoc(
    folderId: string,
    fileName: string,
    bytes: Uint8Array | ArrayBuffer,
  ): Promise<StorageFile> {
    assertDriveId(folderId, 'pasta')
    assertFileName(fileName)
    const body = toUint8Array(bytes)
    if (body.byteLength === 0) {
      throw new StorageProviderError(422, 'Envelope vazio não pode ser enviado.', 'invalid_request')
    }

    const boundary = `braga_${randomHex(16)}`
    const multipart = buildMultipartBody(
      {
        name: fileName,
        parents: [folderId],
        mimeType: BINARY_MIME_TYPE,
      },
      body,
      boundary,
    )

    const data = (await driveRequest(
      this.ctx,
      `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,size,modifiedTime`,
      {
        method: 'POST',
        headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
        // TS 5.9 tipa BodyInit de forma mais estrita que o runtime aceita:
        // Uint8Array é body válido no undici e no browser.
        body: multipart as unknown as BodyInit,
      },
      'json',
      Math.max(this.ctx.timeoutMs, TRANSFER_TIMEOUT_MS),
    )) as unknown

    const file = toStorageFile(data)
    if (!file || typeof (data as { id?: unknown }).id !== 'string') {
      throw new StorageProviderError(502, 'Resposta inválida ao enviar arquivo ao Google Drive.', 'invalid_response')
    }
    // O Drive devolve `size` como string; mantemos sempre número.
    return {
      fileId: file.fileId,
      name: file.name,
      sizeBytes: file.sizeBytes || body.byteLength,
      modifiedAt: file.modifiedAt,
    }
  }

  async replaceEncryptedDoc(
    fileId: string,
    bytes: Uint8Array | ArrayBuffer,
  ): Promise<void> {
    assertDriveId(fileId, 'arquivo')
    const body = toUint8Array(bytes)
    if (body.byteLength === 0) {
      throw new StorageProviderError(422, 'Envelope vazio não pode ser enviado.', 'invalid_request')
    }

    const data = (await driveRequest(
      this.ctx,
      `${DRIVE_UPLOAD_BASE}/files/${encodeURIComponent(fileId)}?uploadType=media&fields=id,name,size,modifiedTime`,
      {
        method: 'PATCH',
        headers: { 'Content-Type': BINARY_MIME_TYPE },
        // TS 5.9 tipa BodyInit de forma mais estrita que o runtime aceita:
        // Uint8Array é body válido no undici e no browser.
        body: body as unknown as BodyInit,
      },
      'json',
      Math.max(this.ctx.timeoutMs, TRANSFER_TIMEOUT_MS),
    )) as unknown

    const file = toStorageFile(data)
    if (!file) {
      throw new StorageProviderError(
        502,
        'Resposta inválida ao atualizar arquivo no Google Drive.',
        'invalid_response',
      )
    }
  }

  async listPatientDocs(folderId: string): Promise<StorageFile[]> {
    assertDriveId(folderId, 'pasta')
    const query = `'${escapeDriveQuery(folderId)}' in parents and trashed=false`
    const raw = await listFiles(this.ctx, query)
    return raw
      .filter((item) => item.trashed !== true)
      .map((item) => toStorageFile(item))
      .filter((item): item is StorageFile => item !== null)
  }

  async downloadEncryptedDoc(fileId: string): Promise<ArrayBuffer> {
    assertDriveId(fileId, 'arquivo')
    const result = await driveRequest(
      this.ctx,
      `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`,
      // O Drive pode responder com redirect para a mídia (arquivos grandes):
      // seguimos apenas redirects emitidos pelo próprio Google.
      { method: 'GET', redirect: 'follow' },
      'bytes',
      Math.max(this.ctx.timeoutMs, TRANSFER_TIMEOUT_MS),
    )
    // `kind: 'bytes'` garante ArrayBuffer; não há conversão/decifração aqui.
    return result as ArrayBuffer
  }

  async deleteEncryptedDoc(fileId: string): Promise<void> {
    assertDriveId(fileId, 'arquivo')
    await driveRequest(
      this.ctx,
      `${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`,
      { method: 'DELETE' },
      'void',
      this.ctx.timeoutMs,
    )
  }
}

/** Factory única usada pelas rotas do BFF. */
export function createStorageProvider(options: GoogleDriveStorageOptions): StorageProvider {
  return new GoogleDriveStorageProvider(options)
}

/** Nome de arquivo de um documento dentro da pasta do paciente. */
export function docStorageFileName(docId: string): string {
  return `${docId}${DOC_FILE_SUFFIX}`
}

/** Extrai o `docId` de um nome `<docId>.braga.enc`; `null` se não casar. */
export function parseDocStorageFileName(fileName: string): string | null {
  if (!fileName.endsWith(DOC_FILE_SUFFIX)) return null
  const docId = fileName.slice(0, -DOC_FILE_SUFFIX.length)
  return PATIENT_ID_PATTERN.test(docId) ? docId : null
}

/** Utilitário compartilhado para o painel/roteador que precisa de base64. */
export function envelopeToBase64(bytes: Uint8Array): string {
  return bytesToBase64(bytes)
}
