/**
 * Helpers server-side do BYOS (Bring Your Own Storage) do portal do parceiro.
 *
 * ## Variáveis de ambiente
 *
 * - `GOOGLE_OAUTH_CLIENT_ID`      — client id OAuth 2.0 (Google Cloud).
 * - `GOOGLE_OAUTH_CLIENT_SECRET`  — client secret OAuth 2.0.
 * - `GOOGLE_OAUTH_REDIRECT_URI`   — opcional; quando ausente usamos
 *   `https://<host-da-requisição>/api/parceiro/storage/callback`.
 *
 * Todas são opcionais no build: sem `GOOGLE_OAUTH_CLIENT_ID` +
 * `GOOGLE_OAUTH_CLIENT_SECRET` a feature fica desabilitada graciosamente
 * (`isStorageConfigured()` → `false` e rotas respondem 503/redirect de erro).
 *
 * ## Zero-Knowledge
 *
 * Este módulo NUNCA vê KEK, DEK, passphrase, código de recuperação ou
 * plaintext de documento. Ele só transporta:
 * - a configuração pública do cofre (`VaultConfig`, só parâmetros KDF/salts);
 * - metadados de status do storage e tokens OAuth (serviço-a-serviço);
 * - envelopes cifrados (`ciphertext`).
 *
 * Tokens OAuth vivem apenas no gateway (cifrados) e, transitoriamente, na
 * memória do processo do BFF. Nunca são devolvidos ao navegador.
 *
 * Server-side only: não importe em componentes client.
 */

import crypto from 'crypto'
import { NextResponse } from 'next/server'
import type { PartnerSession } from '@/lib/partnerAuth'
import {
  PartnerGatewayError,
  partnerErrorResponse,
  partnerFetch,
} from '@/lib/partner-gateway'
import {
  StorageProviderError,
  createStorageProvider,
  type StorageProvider,
} from '@/lib/partner-storage-provider'

/** Escopo OAuth mínimo: só arquivos criados/abertos por este app. */
export const GOOGLE_DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'

export const GOOGLE_AUTHORIZE_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth'
export const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token'
export const GOOGLE_REVOKE_ENDPOINT = 'https://oauth2.googleapis.com/revoke'

/** Cookies `__Host-` do handshake OAuth (HttpOnly, Secure, Path=/). */
export const STORAGE_STATE_COOKIE = '__Host-braga_storage_state'
export const STORAGE_VERIFIER_COOKIE = '__Host-braga_storage_verifier'
export const STORAGE_OAUTH_COOKIE_MAX_AGE = 600
const STORAGE_STATE_TTL_SECONDS = 600

const GATEWAY_STORAGE_PATH = '/api/internal/partner-web/storage'
const GATEWAY_STORAGE_TOKEN_PATH = '/api/internal/partner-web/storage/token'

const TOKEN_EXPIRY_SKEW_MS = 60_000
const GOOGLE_HTTP_TIMEOUT_MS = 10_000
const MAX_TOKEN_EXPIRES_IN_SECONDS = 60 * 60 * 24

/** Status público do storage (nunca inclui tokens). */
export interface PartnerStorageStatus {
  provider: 'GOOGLE_DRIVE'
  status: string
  accountEmail: string | null
  rootFolderId: string | null
  rootFolderName: string | null
  connectedAt: string | null
  lastError: string | null
}

/** Bundle interno de tokens — jamais serializado para o navegador. */
export interface PartnerStorageTokenBundle {
  refreshToken: string | null
  accessToken: string | null
  expiresAt: number | null
}

/** Falha clara quando a clínica ainda não conectou o Google Drive. */
export class StorageNotConnectedError extends Error {
  readonly status = 409

  constructor(message = 'Google Drive não está conectado. Conecte o Google Drive no painel de armazenamento.') {
    super(message)
    this.name = 'StorageNotConnectedError'
  }
}

/** Falha ao renovar o access token junto ao Google (precisa reconectar). */
export class StorageTokenRefreshError extends Error {
  readonly status = 409

  constructor(message = 'Não foi possível renovar o acesso ao Google Drive. Reconecte o Google Drive.') {
    super(message)
    this.name = 'StorageTokenRefreshError'
  }
}

const accessTokenCache = new Map<string, { accessToken: string; expiresAt: number }>()

/** Limpa o cache de access token (por programa ou global). */
export function clearAccessTokenCache(programId?: string): void {
  if (programId) accessTokenCache.delete(programId)
  else accessTokenCache.clear()
}

export function googleOAuthClientId(): string {
  return (process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim()
}

function googleOAuthClientSecret(): string {
  return (process.env.GOOGLE_OAUTH_CLIENT_SECRET || '').trim()
}

/** Feature ligada somente quando há client id + secret configurados. */
export function isStorageConfigured(): boolean {
  return googleOAuthClientId().length > 0 && googleOAuthClientSecret().length > 0
}

/** URI de callback do OAuth (env explícita ou derivada do host da requisição). */
export function oauthRedirectUri(request: Request): string {
  const configured = (process.env.GOOGLE_OAUTH_REDIRECT_URI || '').trim()
  if (configured) return configured

  const hostHeader = (request.headers.get('host') || '').trim().toLowerCase()
  const host = /^[a-z0-9.-]+(?::\d{1,5})?$/.test(hostHeader)
    ? hostHeader
    : new URL(request.url).host.toLowerCase()
  return `https://${host}/api/parceiro/storage/callback`
}

function serviceToken(): string {
  return (process.env.SERVICE_TOKEN || '').trim()
}

function base64Url(buffer: Buffer): string {
  return buffer.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function stateSignature(payload: string): string {
  return crypto
    .createHmac('sha256', serviceToken())
    .update(`partner-storage-state:${payload}`)
    .digest('hex')
}

/**
 * Gera o `state` do OAuth: 32 hex CSPRNG + HMAC-SHA256 (SERVICE_TOKEN),
 * com validade de 10 minutos. O nonce aleatório impede replay; a assinatura
 * impede state forjado por outra origem.
 */
export function createStorageOAuthState(): string {
  if (!serviceToken()) {
    throw new PartnerGatewayError(503, 'Portal do Parceiro indisponível.')
  }
  const payload = base64Url(
    Buffer.from(
      JSON.stringify({
        n: crypto.randomBytes(16).toString('hex'),
        exp: Math.floor(Date.now() / 1000) + STORAGE_STATE_TTL_SECONDS,
      }),
      'utf8',
    ),
  )
  return `${payload}.${stateSignature(payload)}`
}

/** Valida `state` (assinatura HMAC em tempo constante + expiração). */
export function verifyStorageOAuthState(state: string): boolean {
  if (typeof state !== 'string' || state.length > 512) return false
  const [payload, signature, extra] = state.split('.')
  if (!payload || !signature || extra !== undefined) return false
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(payload)) return false
  if (!/^[a-f0-9]{64}$/.test(signature)) return false
  if (!serviceToken()) return false

  const expected = stateSignature(payload)
  const expectedBuffer = Buffer.from(expected, 'utf8')
  const receivedBuffer = Buffer.from(signature, 'utf8')
  if (expectedBuffer.length !== receivedBuffer.length) return false
  if (!crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) return false

  let parsed: { n?: unknown; exp?: unknown }
  try {
    parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      n?: unknown
      exp?: unknown
    }
  } catch {
    return false
  }
  if (typeof parsed.n !== 'string' || !/^[a-f0-9]{32}$/.test(parsed.n)) return false
  if (typeof parsed.exp !== 'number' || !Number.isInteger(parsed.exp)) return false

  const nowSeconds = Math.floor(Date.now() / 1000)
  return parsed.exp > nowSeconds && parsed.exp - nowSeconds <= STORAGE_STATE_TTL_SECONDS + 300
}

/** Comparação em tempo constante de dois segredos em texto. */
export function safeEqualText(left: string, right: string): boolean {
  const a = Buffer.from(String(left), 'utf8')
  const b = Buffer.from(String(right), 'utf8')
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

/** Par PKCE S256 (verifier 32 bytes base64url + challenge SHA-256). */
export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = base64Url(crypto.randomBytes(32))
  const challenge = base64Url(crypto.createHash('sha256').update(verifier).digest())
  return { verifier, challenge }
}

function sanitizeOptionalText(value: unknown, maxLength = 320): string | null {
  return typeof value === 'string' && value.length > 0 && value.length <= maxLength
    ? value
    : null
}

function normalizeStorageStatus(raw: unknown): PartnerStorageStatus | null {
  if (!raw || typeof raw !== 'object') return null
  const record = raw as Record<string, unknown>
  const provider = record.provider
  if (provider !== 'GOOGLE_DRIVE') return null
  return {
    provider: 'GOOGLE_DRIVE',
    status: sanitizeOptionalText(record.status, 40) || 'CONNECTED',
    accountEmail: sanitizeOptionalText(record.accountEmail, 320),
    rootFolderId: sanitizeOptionalText(record.rootFolderId, 256),
    rootFolderName: sanitizeOptionalText(record.rootFolderName, 200),
    connectedAt: sanitizeOptionalText(record.connectedAt, 64),
    lastError: sanitizeOptionalText(record.lastError, 500),
  }
}

/** GET /api/internal/partner-web/storage → status público (sem tokens). */
export async function getStorageStatus(
  session: PartnerSession,
): Promise<PartnerStorageStatus | null> {
  const data = await partnerFetch<{ storage?: unknown }>(
    session,
    GATEWAY_STORAGE_PATH,
    { method: 'GET' },
  )
  return normalizeStorageStatus(data?.storage)
}

export interface SaveStorageInput {
  provider: 'GOOGLE_DRIVE'
  accountEmail?: string | null
  rootFolderId: string
  rootFolderName?: string | null
  refreshToken: string
  accessToken: string
  tokenExpiresAt: string
}

/** PUT /api/internal/partner-web/storage — persiste config + tokens no gateway. */
export async function saveStorageConfig(
  session: PartnerSession,
  input: SaveStorageInput,
): Promise<PartnerStorageStatus | null> {
  const data = await partnerFetch<{ storage?: unknown }>(
    session,
    GATEWAY_STORAGE_PATH,
    { method: 'PUT', body: JSON.stringify(input) },
  )
  return normalizeStorageStatus(data?.storage)
}

/** DELETE /api/internal/partner-web/storage — desconecta o storage. */
export async function removeStorageConfig(
  session: PartnerSession,
): Promise<PartnerStorageStatus | null> {
  const data = await partnerFetch<{ storage?: unknown }>(
    session,
    GATEWAY_STORAGE_PATH,
    { method: 'DELETE' },
  )
  return normalizeStorageStatus(data?.storage)
}

function parseExpiresAt(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    // Aceita segundos ou milissegundos (defensivo contra versões do gateway).
    return value < 1e12 ? value * 1000 : value
  }
  if (typeof value === 'string' && value.length > 0) {
    const numeric = Number(value)
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric < 1e12 ? numeric * 1000 : numeric
    }
    const parsed = Date.parse(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

/** GET /api/internal/partner-web/storage/token → bundle interno de tokens. */
export async function getStorageToken(
  session: PartnerSession,
): Promise<PartnerStorageTokenBundle> {
  let data: {
    refreshToken?: unknown
    accessToken?: unknown
    tokenExpiresAt?: unknown
  } = {}
  try {
    data = await partnerFetch<{
      refreshToken?: unknown
      accessToken?: unknown
      tokenExpiresAt?: unknown
    }>(session, GATEWAY_STORAGE_TOKEN_PATH, { method: 'GET' })
  } catch (err) {
    if (err instanceof PartnerGatewayError && err.status === 404) {
      throw new StorageNotConnectedError()
    }
    throw err
  }

  return {
    refreshToken: sanitizeOptionalText(data?.refreshToken, 4096),
    accessToken: sanitizeOptionalText(data?.accessToken, 4096),
    expiresAt: parseExpiresAt(data?.tokenExpiresAt),
  }
}

/** PUT /api/internal/partner-web/storage/token — persiste access token renovado. */
export async function saveStorageToken(
  session: PartnerSession,
  accessToken: string,
  expiresAt: number,
): Promise<void> {
  await partnerFetch(session, GATEWAY_STORAGE_TOKEN_PATH, {
    method: 'PUT',
    body: JSON.stringify({
      accessToken,
      tokenExpiresAt: new Date(expiresAt).toISOString(),
    }),
  })
}

interface GoogleTokenResponse {
  access_token?: unknown
  expires_in?: unknown
  refresh_token?: unknown
}

/** Troca o refresh token por um access token novo (server-side, sem logar). */
async function refreshGoogleAccessToken(
  refreshToken: string,
): Promise<{ accessToken: string; expiresAt: number }> {
  if (!isStorageConfigured()) {
    throw new StorageTokenRefreshError(
      'Integração com o Google Drive não configurada neste ambiente.',
    )
  }

  const body = new URLSearchParams({
    grant_type: 'refresh_token',
    client_id: googleOAuthClientId(),
    client_secret: googleOAuthClientSecret(),
    refresh_token: refreshToken,
  })

  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
    signal: AbortSignal.timeout(GOOGLE_HTTP_TIMEOUT_MS),
  }).catch(() => null)

  if (!response) throw new StorageTokenRefreshError()

  if (!response.ok) {
    // Corpo do erro é descartado: pode conter detalhes de OAuth.
    void response.arrayBuffer().catch(() => undefined)
    throw new StorageTokenRefreshError()
  }

  const data = (await response.json().catch(() => null)) as GoogleTokenResponse | null
  if (!data) throw new StorageTokenRefreshError()

  const accessToken = sanitizeOptionalText(data?.access_token, 4096)
  if (!accessToken) throw new StorageTokenRefreshError()

  const expiresInRaw = Number(data?.expires_in)
  const expiresInSeconds =
    Number.isFinite(expiresInRaw) && expiresInRaw > 0
      ? Math.min(expiresInRaw, MAX_TOKEN_EXPIRES_IN_SECONDS)
      : 3600

  return {
    accessToken,
    expiresAt: Date.now() + expiresInSeconds * 1000,
  }
}

/**
 * Devolve um access token válido do Google Drive, renovando e persistindo
 * no gateway quando estiver expirado (margem de 60s) ou ausente.
 * Cache em memória por `programId` evita bater no gateway a cada request.
 */
export async function getValidAccessToken(session: PartnerSession): Promise<string> {
  const now = Date.now()
  const cached = accessTokenCache.get(session.programId)
  if (cached && cached.expiresAt - now > TOKEN_EXPIRY_SKEW_MS) {
    return cached.accessToken
  }

  const bundle = await getStorageToken(session)
  if (!bundle.refreshToken) {
    throw new StorageNotConnectedError()
  }

  if (
    bundle.accessToken &&
    bundle.expiresAt !== null &&
    bundle.expiresAt - now > TOKEN_EXPIRY_SKEW_MS
  ) {
    accessTokenCache.set(session.programId, {
      accessToken: bundle.accessToken,
      expiresAt: bundle.expiresAt,
    })
    return bundle.accessToken
  }

  const refreshed = await refreshGoogleAccessToken(bundle.refreshToken)
  accessTokenCache.set(session.programId, {
    accessToken: refreshed.accessToken,
    expiresAt: refreshed.expiresAt,
  })

  // Persistir é melhor esforço: uma falha aqui não invalida o token em memória.
  await saveStorageToken(session, refreshed.accessToken, refreshed.expiresAt).catch(
    () => undefined,
  )

  return refreshed.accessToken
}

/** Contexto pronto para as rotas de documentos (config + provider autenticado). */
export interface PartnerStorageContext {
  status: PartnerStorageStatus
  accessToken: string
  provider: StorageProvider
}

/** Abre o contexto do storage garantindo conexão + pasta raiz configurada. */
export async function openStorage(
  session: PartnerSession,
): Promise<PartnerStorageContext> {
  const status = await getStorageStatus(session)
  if (!status || !status.rootFolderId) {
    throw new StorageNotConnectedError()
  }
  const accessToken = await getValidAccessToken(session)
  return {
    status,
    accessToken,
    provider: createStorageProvider({
      accessToken,
      rootFolderId: status.rootFolderId,
    }),
  }
}

/**
 * Revogação best-effort do refresh token junto ao Google.
 * Ignora qualquer falha (token já expirado/revogado é estado válido).
 */
export async function revokeGoogleAccessToken(refreshToken: string): Promise<void> {
  if (!refreshToken) return
  try {
    await fetch(`${GOOGLE_REVOKE_ENDPOINT}?token=${encodeURIComponent(refreshToken)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      cache: 'no-store',
      signal: AbortSignal.timeout(GOOGLE_HTTP_TIMEOUT_MS),
    })
  } catch {
    // silencioso de propósito
  }
}

/** Falha no handshake OAuth (código inválido, client recusado, etc.). */
export class StorageOAuthError extends Error {
  readonly status = 502
  readonly reason: string

  constructor(reason: string, message = 'Falha ao concluir a conexão com o Google Drive.') {
    super(message)
    this.name = 'StorageOAuthError'
    this.reason = reason
  }
}

export interface GoogleAuthorizationCodeResult {
  accessToken: string
  refreshToken: string | null
  expiresAt: number
  scope: string | null
}

/** Troca o `code` do OAuth por tokens (server-side, com PKCE code_verifier). */
export async function exchangeAuthorizationCode(params: {
  code: string
  codeVerifier: string
  redirectUri: string
}): Promise<GoogleAuthorizationCodeResult> {
  if (!isStorageConfigured()) {
    throw new StorageOAuthError('nao_configurado', 'Integração com o Google Drive não configurada.')
  }

  const body = new URLSearchParams({
    grant_type: 'authorization_code',
    code: params.code,
    client_id: googleOAuthClientId(),
    client_secret: googleOAuthClientSecret(),
    redirect_uri: params.redirectUri,
    code_verifier: params.codeVerifier,
  })

  const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
    cache: 'no-store',
    signal: AbortSignal.timeout(GOOGLE_HTTP_TIMEOUT_MS),
  }).catch(() => null)

  if (!response) throw new StorageOAuthError('timeout')

  if (!response.ok) {
    void response.arrayBuffer().catch(() => undefined)
    throw new StorageOAuthError('troca_recusada')
  }

  const data = (await response.json().catch(() => null)) as
    | (GoogleTokenResponse & { scope?: unknown })
    | null
  if (!data) throw new StorageOAuthError('resposta_invalida')

  const accessToken = sanitizeOptionalText(data?.access_token, 4096)
  if (!accessToken) throw new StorageOAuthError('sem_access_token')

  const expiresInRaw = Number(data?.expires_in)
  const expiresInSeconds =
    Number.isFinite(expiresInRaw) && expiresInRaw > 0
      ? Math.min(expiresInRaw, MAX_TOKEN_EXPIRES_IN_SECONDS)
      : 3600

  return {
    accessToken,
    refreshToken: sanitizeOptionalText(data?.refresh_token, 4096),
    expiresAt: Date.now() + expiresInSeconds * 1000,
    scope: sanitizeOptionalText(data?.scope, 500),
  }
}

/** Resposta de erro padronizada para rotas de storage (no-store). */
export function storageErrorResponse(err: unknown): NextResponse {
  if (err instanceof StorageNotConnectedError || err instanceof StorageTokenRefreshError) {
    return NextResponse.json(
      { detail: err.message },
      { status: err.status, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  if (err instanceof StorageProviderError) {
    const statusByCode: Record<string, number> = {
      invalid_identifier: 422,
      invalid_request: 422,
      not_found: 404,
      unauthorized: 409,
      rate_limited: 429,
      invalid_response: 502,
      upstream_error: 502,
    }
    return NextResponse.json(
      { detail: err.message },
      { status: statusByCode[err.code] ?? 502, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  return partnerErrorResponse(err)
}
