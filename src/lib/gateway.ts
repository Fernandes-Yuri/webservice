/**
 * Cliente HTTP do Gateway API — substitui o acesso direto ao RDS (D-WS1 / D50).
 *
 * O portal Next.js não segura mais credencial de banco. Todas as leituras e
 * operações administrativas passam por aqui, autenticadas com um token de
 * serviço de escopo reduzido (SERVICE_TOKEN) que o gateway valida com
 * compare_digest. O RDS permanece 100% privado na VPC.
 *
 * Segurança: SERVICE_TOKEN nunca é logado nem exposto ao cliente do browser.
 * Ele vive apenas no servidor (Render) e só trafega na chamada server→gateway.
 */

import crypto from 'crypto'
import { isIP } from 'node:net'

/** URL base do gateway. Default de produção; override por env para homelab. */
const GATEWAY_BASE_URL =
  process.env.GATEWAY_BASE_URL || 'https://api.bragasaude.online'

/** Token de serviço — escopo reduzido, próprio do portal. */
const SERVICE_TOKEN = process.env.SERVICE_TOKEN || ''

/**
 * Segredo que isenta a chamada do portal da regra geo da Cloudflare
 * (doc 09). O portal roda no Render (fora do BR); sem isto, o WAF
 * bloqueia a chamada de servico e todo login falha com 401 enganoso.
 * Deve ser o MESMO valor configurado na regra do WAF e no .env do Render.
 */
const INTERNAL_BYPASS_TOKEN = process.env.INTERNAL_BYPASS_TOKEN || ''

/** Timeout: o gateway responde rápido; travar o portal não é opção. */
const FETCH_TIMEOUT_MS = 8000

/** Identidade da sessão já validada no portal; vinculada à rota por 45s. */
function identityHeaders(email: string, path: string): Record<string, string> {
  if (!SERVICE_TOKEN) throw new Error('Serviço indisponível.')
  const payload = Buffer.from(JSON.stringify({ email, path, exp: Math.floor(Date.now() / 1000) + 45 })).toString('base64url')
  const signature = crypto.createHmac('sha256', SERVICE_TOKEN).update(payload).digest('hex')
  return { 'X-Admin-Identity': `${payload}.${signature}` }
}

/** IP vem exclusivamente do getClientIp do Route Handler, nunca do body. */
function portalContextHeaders(path: string, clientIp?: string): Record<string, string> {
  if (clientIp === undefined || !SERVICE_TOKEN) return {}
  const ip = isIP(clientIp) ? clientIp : 'unknown'
  const encoded = Buffer.from(JSON.stringify({ path, method: 'POST', ip,
    exp: Math.floor(Date.now() / 1000) + 45 })).toString('base64url')
  const signature = crypto.createHmac('sha256', SERVICE_TOKEN).update(encoded).digest('hex')
  return { 'X-Security-Context': `${encoded}.${signature}` }
}

export interface FeedbackItem {
  id: string
  userId: string | null
  userEmail: string | null
  userName: string | null
  category: string
  title: string | null
  message: string
  inputMethod: string | null
  appVersion: string | null
  deviceInfo: string | null
  status: string
  createdAt: string
  repliesCount: number
  screenshotBase64?: string | null
}

export interface FeedbackListResponse {
  success: boolean
  data: FeedbackItem[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  /** KPIs agregados calculados no gateway sobre a mesma base filtrada. */
  stats?: {
    total: number
    pending: number
    highPriority: number
    suggestions: number
    bugs: number
    steps: number
    exams: number
    investigating: number
    resolved: number
  } | null
}

export interface BlockedIpEntry {
  ip: string
  reason: string | null
  violations: number | null
  blockedUntil: string | null
  createdAt: string | null
}

export interface ActiveUsersMetrics {
  success: boolean
  activeUsers: number
  totalUsers: number
  days: number
}

export interface DistributionEntry {
  faixa: string
  usuarios: number | null
}

export interface EngagementMetrics {
  success: boolean
  streakDistribution: DistributionEntry[]
  levelDistribution: DistributionEntry[]
}

export interface NotificationsMetrics {
  success: boolean
  notificationsEnabled: number
  totalUsers: number
  optInRate: number
  actionsByChannel: { channel: string; total: number | null }[]
}

export interface FeatureUsageMetrics {
  success: boolean
  days: number
  topActions: { action: string; total: number | null }[]
}

/**
 * Faz uma chamada autenticada ao gateway. Lança em vez de engolir erro —
 * quem chama decide como degradar (a maioria das rotas retorna 502/503).
 */
async function gatewayFetch<T>(path: string, init?: RequestInit): Promise<T> {
  if (!SERVICE_TOKEN) {
    throw new Error(
      'SERVICE_TOKEN não configurado — o portal não pode chamar o gateway.'
    )
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const res = await fetch(`${GATEWAY_BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${SERVICE_TOKEN}`,
        'Content-Type': 'application/json',
        // Isenta esta chamada da regra geo da Cloudflare (doc 09). O portal
        // roda fora do BR; sem isto, o WAF bloqueia a chamada de servico e
        // o login falha com 401 enganoso. O valor e um segredo compartilhado
        // — um atacante externo nao o possui, entao nao pode forjar a isencao.
        'X-Internal-Bypass': INTERNAL_BYPASS_TOKEN,
        ...(init?.headers || {}),
      },
      signal: controller.signal,
    })

    if (!res.ok) {
      // Não loga o token; o path e o status já bastam para diagnosticar.
      const body = await res.text().catch(() => '')
      throw new Error(
        `Gateway ${res.status} em ${path}: ${body.slice(0, 200)}`
      )
    }
    return (await res.json()) as T
  } finally {
    clearTimeout(timeout)
  }
}

// ---- Feedback ----------------------------------------------------------

export async function listFeedback(params: {
  page?: number
  limit?: number
  category?: string
  status?: string
  search?: string
}): Promise<FeedbackListResponse> {
  const q = new URLSearchParams()
  if (params.page) q.set('page', String(params.page))
  if (params.limit) q.set('limit', String(params.limit))
  if (params.category && params.category !== 'all')
    q.set('category', params.category)
  if (params.status && params.status !== 'all') q.set('status', params.status)
  if (params.search) q.set('search', params.search)
  const query = q.toString()
  return gatewayFetch<FeedbackListResponse>(
    `/api/admin/feedback${query ? `?${query}` : ''}`
  )
}

export async function updateFeedbackStatus(
  feedbackId: string,
  status: string
): Promise<{ success: boolean; status: string }> {
  return gatewayFetch(`/api/admin/feedback/${feedbackId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export async function replyFeedback(
  feedbackId: string,
  body: string,
  author?: string
): Promise<{ success: boolean; id: string; createdAt: string }> {
  return gatewayFetch(`/api/admin/feedback/${feedbackId}/reply`, {
    method: 'POST',
    body: JSON.stringify({ body, author }),
  })
}

// ---- Feedback (app Android) -----------------------------------

export interface CreateFeedbackPayload {
  id: string
  userId: string | null
  userEmail: string | null
  userName: string | null
  category: string
  title: string | null
  message: string
  inputMethod?: string
  appVersion?: string
  deviceInfo?: string | null
  screenshotBase64?: string | null
  screenshotUrl?: string | null
  isHighPriority?: boolean
  riskReason?: string | null
}

/** POST /api/sync/feedback — cria feedback no gateway (D-WS1/T-13). */
export async function createFeedback(payload: CreateFeedbackPayload, idToken: string, clientIp?: string): Promise<{ success: boolean; id: string }> {
  const result = await gatewayFetch<{ status: string; persisted: boolean; id: string }>(
    '/api/sync/feedback', { method: 'POST', body: JSON.stringify(payload), headers: {
      Authorization: `Bearer ${idToken}`, ...portalContextHeaders('/api/sync/feedback', clientIp),
      ...(payload.appVersion && /^[0-9A-Za-z.+_-]{1,32}$/.test(payload.appVersion) ? { 'X-App-Version': payload.appVersion } : {}) } }
  )
  if (result.status !== 'success' || result.persisted !== true || result.id !== payload.id) throw new Error('Gateway não confirmou a persistência do feedback.')
  return { success: true, id: result.id }
}

export interface DeleteUserDataResult {
  success: boolean
  deleted: boolean
  user_id: string
  storageCleanupPending: boolean
}
export async function deleteUserData(userId: string, email: string): Promise<DeleteUserDataResult> {
  const path = '/api/admin/delete-user-data'
  return gatewayFetch(path, { method: 'POST', body: JSON.stringify({ userId }), headers: identityHeaders(email, path) })
}
export async function blockIp(ip: string, reason: string, minutes = 1440, email: string): Promise<void> {
  await moderationFetch(email, '/api/admin/blocked-ips', { method: 'POST', body: JSON.stringify({ ip, reason, minutes }) })
}
export async function unblockIp(ip: string, email: string): Promise<void> {
  await moderationFetch(email, `/api/admin/blocked-ips/${encodeURIComponent(ip)}`, { method: 'DELETE' })
}
export async function checkBlockedIp(ip: string): Promise<boolean> {
  const result = await gatewayFetch<{ blocked: boolean }>(`/api/admin/blocked-ips/check?ip=${encodeURIComponent(ip)}`)
  return result.blocked === true
}

// ---- IPs bloqueados ----------------------------------------------------

export async function listBlockedIps(
  email: string, limit = 200
): Promise<{ success: boolean; data: BlockedIpEntry[] }> {
  return moderationFetch(email, `/api/admin/blocked-ips?limit=${limit}`)
}

export class ModerationError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

/** Exclusivo dos Route Handlers; identidade sempre vem da sessão validada. */
export async function moderationFetch<T>(email: string, path: string, init?: RequestInit): Promise<T> {
  if (!SERVICE_TOKEN) throw new ModerationError(503, 'Serviço administrativo indisponível.')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const response = await fetch(`${GATEWAY_BASE_URL}${path}`, {
      ...init, cache: 'no-store', signal: controller.signal,
      headers: { Authorization: `Bearer ${SERVICE_TOKEN}`, 'Content-Type': 'application/json',
        'X-Internal-Bypass': INTERNAL_BYPASS_TOKEN,
        ...identityHeaders(email, path.split('?')[0]) },
    })
    const data = await response.json().catch(() => null)
    if (!response.ok) {
      const detail = typeof data?.detail === 'string' ? data.detail :
        Array.isArray(data?.detail) ? data.detail.map((item: { msg?: string }) => item.msg || 'Campo inválido.').join(' ') : 'Falha no serviço administrativo.'
      throw new ModerationError(response.status, detail.slice(0, 1000))
    }
    return data as T
  } catch (error) {
    if (error instanceof ModerationError) throw error
    throw new ModerationError(502, 'Falha de comunicação com o serviço administrativo.')
  } finally { clearTimeout(timeout) }
}

// ---- Autenticação (proxy de login) -------------------------------------

/**
 * Verifica credenciais de admin no gateway (doc 12).
 *
 * O portal não consegue chegar no RDS (privado, fora da VPC no Render).
 * O gateway, na EC2, consulta admin_users e devolve apenas o veredito.
 * O token de sessão (HMAC/ADMIN_SESSION_SECRET) é cunhado aqui no portal
 * — a secret nunca cruza a rede e o gateway nunca aprende um token.
 *
 * Retorna null quando as credenciais são inválidas (fail-closed) ou o
 * serviço indisponível; quem chama decide o HTTP code.
 */
export interface AdminLoginResult {
  id: string
  email: string
  role: string
  totp_enabled: boolean
  session_version: number
}

export async function adminLogin(
  email: string,
  password: string,
  clientIp?: string
): Promise<AdminLoginResult | null> {
  try {
    const res = await gatewayFetch<{ success: boolean; user: AdminLoginResult }>(
      '/api/admin/login',
      { method: 'POST', body: JSON.stringify({ email, password }), headers: portalContextHeaders('/api/admin/login', clientIp) }
    )
    if (!res?.success || !res.user) return null
    return res.user
  } catch {
    // Erro de rede/gateway → fail-closed: não autentica por defeito.
    return null
  }
}

export interface AdminRegisterResult {
  id: string
  email: string
  name: string
  role: string
}

/**
 * Cadastra um admin novo no gateway (doc 12).
 *
 * O gateway valida o código TOTP MASTER (ADMIN_TOTP_MASTER — sem ele,
 * qualquer um com SERVICE_TOKEN criaria contas), gera o hash bcrypt e
 * grava no RDS. Retorna null em qualquer falha (fail-closed).
 */
export async function adminRegister(
  name: string,
  email: string,
  password: string,
  masterTotpCode: string
): Promise<AdminRegisterResult | null> {
  try {
    const res = await gatewayFetch<{ success: boolean; user: AdminRegisterResult }>(
      '/api/admin/register',
      {
        method: 'POST',
        body: JSON.stringify({
          name, email, password, master_totp_code: masterTotpCode
        }),
      }
    )
    if (!res?.success || !res.user) return null
    return res.user
  } catch {
    return null
  }
}

// ---- TOTP (conta do admin) ---------------------------------------------

export interface TotpEnrollResult {
  success: boolean
  otpauthUri: string
  secret: string
}

export interface TotpStatusResult {
  success: boolean
  enabled: boolean
  recoveryLeft: number
}

export interface TotpDisableResult {
  success: boolean
  message: string
}

export async function totpConfirm(email: string, totpCode: string): Promise<{ success: boolean; recoveryCodes: string[] }> {
  const path = '/api/admin/totp/confirm'
  return gatewayFetch(path, {
    method: 'POST', headers: identityHeaders(email, path),
    body: JSON.stringify({ email, totpCode }), cache: 'no-store',
  })
}

export interface LoginStep2Result {
  id: string
  email: string
  name: string
  role: string
  session_version: number
}

export async function adminSessionValid(email: string, version: number): Promise<boolean> {
  const path = '/api/admin/session-check'
  const result = await gatewayFetch<{ valid: boolean }>(path, {
    method: 'POST', headers: identityHeaders(email, path),
    body: JSON.stringify({ email, version }), cache: 'no-store',
  })
  return result.valid === true
}

export async function resetAdminPassword(email: string, password: string, code: string): Promise<{ success: boolean; message: string }> {
  return gatewayFetch('/api/admin/password-reset', {
    method: 'POST', body: JSON.stringify({ email, password, master_totp_code: code }), cache: 'no-store',
  })
}

export async function nativeChallenge(action: 'create' | 'check' | 'verify', payload: {
  id: string; binding: string; purpose: string; answer: number
}): Promise<{ success: boolean; precision?: number }> {
  return gatewayFetch(`/api/admin/challenge/${action}`, {
    method: 'POST', body: JSON.stringify(payload), cache: 'no-store',
  })
}

/**
 * Segundo passo do login admin: valida senha + TOTP (ou recovery code).
 * O token de sessao e gerado no portal apos validacao bem-sucedida.
 */
export async function loginStep2(
  email: string,
  password: string,
  totpCode?: string,
  recoveryCode?: string,
  clientIp?: string
): Promise<LoginStep2Result | null> {
  try {
    const res = await gatewayFetch<{ success: boolean; user: LoginStep2Result }>(
      '/api/admin/login-step2',
      {
        method: 'POST',
        headers: portalContextHeaders('/api/admin/login-step2', clientIp),
        body: JSON.stringify({ email, password, totpCode, recoveryCode }),
      }
    )
    if (!res?.success || !res.user) return null
    return res.user
  } catch {
    return null
  }
}

/**
 * Gera segredo TOTP pendente para a conta (ativa apos confirmacao).
 */
export async function totpEnroll(
  email: string
): Promise<TotpEnrollResult | null> {
  try {
    const res = await gatewayFetch<{ success: boolean; otpauthUri: string; secret: string }>(
      '/api/admin/totp/enroll',
      {
        method: 'POST',
        headers: identityHeaders(email, '/api/admin/totp/enroll'),
        body: JSON.stringify({ email }),
      }
    )
    if (!res?.success) return null
    return { success: true, otpauthUri: res.otpauthUri, secret: res.secret }
  } catch {
    return null
  }
}

/**
 * Retorna status TOTP da conta logada (enabled + recovery codes restantes).
 */
export async function totpStatus(email: string): Promise<TotpStatusResult | null> {
  try {
    const res = await gatewayFetch<{ success: boolean; enabled: boolean; recoveryLeft: number }>(
      '/api/admin/totp/status',
      { headers: identityHeaders(email, '/api/admin/totp/status'), cache: 'no-store' }
    )
    if (!res?.success) return null
    return { success: true, enabled: res.enabled, recoveryLeft: res.recoveryLeft }
  } catch {
    return null
  }
}

/**
 * Desabilita TOTP da conta (exige codigo atual para confirmar).
 */
export async function totpDisable(
  email: string,
  totpCode: string
): Promise<TotpDisableResult | null> {
  try {
    const res = await gatewayFetch<{ success: boolean; message: string }>(
      '/api/admin/totp/disable',
      {
        method: 'POST',
        headers: identityHeaders(email, '/api/admin/totp/disable'),
        body: JSON.stringify({ email, totpCode }),
      }
    )
    if (!res?.success) return null
    return { success: true, message: res.message }
  } catch {
    return null
  }
}

// ---- Métricas (aggregate-only, k-anonimato no gateway) -----------------

export async function getActiveUsersMetrics(
  days = 7
): Promise<ActiveUsersMetrics> {
  return gatewayFetch<ActiveUsersMetrics>(
    `/api/admin/metrics/active-users?days=${days}`
  )
}

export async function getEngagementMetrics(): Promise<EngagementMetrics> {
  return gatewayFetch<EngagementMetrics>('/api/admin/metrics/engagement')
}

export async function getNotificationsMetrics(): Promise<NotificationsMetrics> {
  return gatewayFetch<NotificationsMetrics>('/api/admin/metrics/notifications')
}

export async function getFeatureUsageMetrics(
  days = 30
): Promise<FeatureUsageMetrics> {
  return gatewayFetch<FeatureUsageMetrics>(
    `/api/admin/metrics/feature-usage?days=${days}`
  )
}

// ---- Preços e catálogo de alimentos ---------------------------------------

/** Unidade de medição do ingrediente; a mesma aceita pelo catálogo. */
export type GroceryUnit = 'kg' | 'L' | 'un'

/**
 * Origem do preço resolvido, na prioridade que o app também usa:
 * manual (admin) > community (contribuições) > estimated (IPCA/CEAGESP) >
 * unavailable (pendente de definição).
 */
export type GrocerySource = 'manual' | 'community' | 'estimated' | 'unavailable'

/**
 * Unidade de venda comercial, sempre da mesma dimensão da unidade canônica:
 * kg aceita kg/g, L aceita L/ml, un aceita un/dz (dúzia).
 */
export type GrocerySaleUnit = 'kg' | 'g' | 'L' | 'ml' | 'un' | 'dz'

/** Embalagem declarada pelo admin; os três campos andam juntos ou ausentes. */
export interface GrocerySalePack {
  sale_price: number
  sale_size: number
  sale_unit: GrocerySaleUnit
}

export interface GroceryIngredient {
  slug: string
  name: string
  unit: GroceryUnit
  group: string
  active: boolean
  price_avg: number | null
  price_min: number | null
  price_max: number | null
  source: GrocerySource
  updated_at: string
  contributors: number
  contributions_total: number
  minimum: number
  step: number
  grams_per_unit: number | null
  needs_manual: boolean
  /** Preço/tamanho/unidade digitados pelo admin, quando o preço veio de embalagem. */
  sale_price: number | null
  sale_size: number | null
  sale_unit: GrocerySaleUnit | null
  /** Unidades de venda que a UI oferece para a unidade canônica do item. */
  sale_unit_options: GrocerySaleUnit[]
}

export interface GroceryPricesResponse {
  success: boolean
  items: GroceryIngredient[]
  total: number
}

export interface GroceryMissingResponse {
  success: boolean
  total: number
  items: GroceryIngredient[]
}

/** Campos aceitos pelo CRUD de ingredientes (nome e unidade na criação). */
export interface GroceryIngredientPayload {
  name?: string
  unit?: GroceryUnit
  aliases?: string[]
  grams_per_unit?: number | null
  step?: number
  minimum?: number | null
  group?: string
  food_ids?: string[]
  active?: boolean
}

export interface GroceryIngredientMutation {
  success: boolean
  item: {
    slug: string
    name: string
    unit: string
    active: boolean
    revision: number | null
    details: Record<string, unknown>
    avisos?: string[]
  }
}

export interface GroceryImportResult {
  importados: number
  erros: number
  detalhes: Array<Record<string, unknown>>
}

/**
 * Lista o catálogo de ingredientes com preço resolvido (pendentes primeiro).
 */
export async function listGroceryPrices(): Promise<GroceryPricesResponse> {
  return gatewayFetch<GroceryPricesResponse>('/api/admin/grocery-prices')
}

/**
 * Lista apenas os ingredientes sem preço resolvido.
 */
export async function listGroceryMissing(): Promise<GroceryMissingResponse> {
  return gatewayFetch<GroceryMissingResponse>('/api/admin/grocery-prices/missing')
}

/**
 * Define um preço manual para o ingrediente.
 *
 * Aceita a embalagem comercial declarada pelo admin (ex.: R$ 12,90 por 300 g).
 * Com embalagem, o backend normaliza o preço para a unidade canônica do
 * item e guarda o que foi digitado, para o painel exibir os dois valores.
 */
export async function setGroceryPriceManual(
  slug: string,
  price: number,
  sale?: GrocerySalePack | null
): Promise<{ success: boolean }> {
  return gatewayFetch<{ success: boolean }>(
    `/api/admin/grocery-prices/ingredient/${encodeURIComponent(slug)}`,
    {
      method: 'PUT',
      body: JSON.stringify(sale ? { price, ...sale } : { price }),
    }
  )
}

/**
 * Importa preços manuais em lote (CSV UTF-8 ou lista JSON), por slug ou nome.
 */
export async function importIngredientPrices(
  body: string,
  contentType: string
): Promise<GroceryImportResult> {
  return gatewayFetch<GroceryImportResult>(
    '/api/admin/grocery-prices/import-ingredients',
    { method: 'POST', body, headers: { 'Content-Type': contentType } }
  )
}

/** Cria um ingrediente novo no catálogo da lista de compras. */
export async function createGroceryIngredient(
  payload: GroceryIngredientPayload
): Promise<GroceryIngredientMutation> {
  return gatewayFetch<GroceryIngredientMutation>('/api/admin/grocery-ingredients', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/** Edita nome, unidade, metadados ou situação ativo/inativo do ingrediente. */
export async function updateGroceryIngredient(
  slug: string,
  payload: GroceryIngredientPayload
): Promise<GroceryIngredientMutation> {
  return gatewayFetch<GroceryIngredientMutation>(
    `/api/admin/grocery-ingredients/${encodeURIComponent(slug)}`,
    { method: 'PATCH', body: JSON.stringify(payload) }
  )
}

/**
 * Exclui o ingrediente definitivamente. O gateway recusa (409) quando há
 * contribuições de usuários — nesse caso o caminho seguro é desativar.
 */
export async function deleteGroceryIngredient(
  slug: string
): Promise<GroceryIngredientMutation> {
  return gatewayFetch<GroceryIngredientMutation>(
    `/api/admin/grocery-ingredients/${encodeURIComponent(slug)}`,
    { method: 'DELETE' }
  )
}

export async function importIngredientMetadata(body: string, contentType: string): Promise<GroceryImportResult> {
  return gatewayFetch<GroceryImportResult>('/api/admin/grocery-ingredients/import', {
    method: 'POST', body, headers: { 'Content-Type': contentType },
  })
}


// Central editorial de embalagens e cotações: transporte somente no servidor.
export async function groceryRetailGateway(action: 'list' | 'save' | 'compare', payload?: unknown): Promise<unknown> {
  const path = action === 'compare' ? '/api/catalog/grocery/basket-comparison' : '/api/admin/grocery/retail'
  return gatewayFetch(path, action === 'list' ? { cache: 'no-store' } : {
    method: action === 'save' ? 'PUT' : 'POST', body: JSON.stringify(payload),
  })
}


export async function groceryEditorialGateway(
  action: import('./grocery-editorial').EditorialAction, editionId?: string, payload?: unknown,
): Promise<unknown> {
  const root = '/api/admin/grocery/editions'
  const suffix = action === 'preview' ? '/preview' : ['history', 'publish', 'release'].includes(action) ? '/publications' : ''
  const path = action === 'list' || action === 'create' ? root : `${root}/${encodeURIComponent(editionId || '')}${suffix}`
  const method = ['create', 'publish'].includes(action) ? 'POST' : ['save', 'release'].includes(action) ? 'PUT' : 'GET'
  return gatewayFetch(path, method === 'GET' ? { cache: 'no-store' } : { method, body: JSON.stringify(payload) })
}
