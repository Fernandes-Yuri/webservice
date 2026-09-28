import { getErrorMessage } from '@/lib/api-utils'
import {
  listFeedback,
  updateFeedbackStatus,
  type FeedbackItem,
} from '@/lib/gateway'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'

/**
 * Rota de feedback — agora consumindo o Gateway API (D-WS1 / D50).
 *
 * O portal não toca mais no RDS: toda leitura e escrita passa pelo gateway
 * com SERVICE_TOKEN. A tabela 'feedbacks' (a do gateway, escrita pelo app)
 * é a fonte única; a 'feedback' (singular) era uma cópia divergente.
 */

export interface FeedbackRecord {
  id: string
  userId?: string | null
  userEmail?: string | null
  userName?: string | null
  category: string
  title?: string | null
  message: string
  inputMethod?: string | null
  appVersion?: string | null
  deviceInfo?: string | null
  screenshotBase64?: string | null
  screenshotUrl?: string | null
  status: string
  isHighPriority?: boolean
  riskReason?: string | null
  createdAt: string
  updatedAt?: string | null
}

/**
 * Mapeia um item do gateway para o formato que o painel/export consomem.
 *
 * D-WS03 (28/09/2026): a tabela 'feedbacks' do gateway não carrega a coluna
 * is_high_priority (só a 'feedback' singular tinha), então o painel exibia
 * TODA linha como "Normal" — inclusive relatos críticos. A prioridade é
 * derivada aqui reaplicando checkCriticalRisk, a MESMA regra que o POST
 * (linha ~209) usa ao gravar. Assim o critério do painel é idêntico ao que
 * originou a marcação, sem inventar regra nova.
 *
 * Obs: a tabela 'feedbacks' do gateway não carrega screenshot (só o
 * 'feedback' singular tinha). A Frente 3 (migration 014) pode adicionar
 * essa coluna; até lá exportamos null — o painel mostra "sem print".
 */
function itemToRecord(item: FeedbackItem): FeedbackRecord {
  const risk = checkCriticalRisk(item.message, item.title ?? null)
  return {
    id: item.id,
    userId: item.userId,
    userEmail: item.userEmail,
    userName: item.userName,
    category: item.category,
    title: item.title,
    message: item.message,
    inputMethod: item.inputMethod,
    appVersion: item.appVersion,
    deviceInfo: item.deviceInfo,
    screenshotBase64: null,
    screenshotUrl: null,
    status: item.status,
    isHighPriority: risk.isHighPriority,
    riskReason: risk.riskReason,
    createdAt: item.createdAt,
  }
}

/**
 * Lê todos os feedbacks via gateway — usado por /api/feedback/export.
 * Puxa em páginas até esgotar (o export quer a lista completa).
 */
export async function readFeedbacks(): Promise<FeedbackRecord[]> {
  const PAGE = 100
  const out: FeedbackRecord[] = []
  let page = 1
  // Limite de segurança: 50 páginas = 5.000 itens. Acima disso, algo está
  // errado (ou o produto tem um problema muito maior que um export).
  for (let i = 0; i < 50; i++) {
    const res = await listFeedback({ page, limit: PAGE })
    out.push(...res.data.map(itemToRecord))
    if (page >= res.pagination.totalPages) break
    page++
  }
  return out
}

/**
 * GET /api/feedback — Lista feedbacks para o painel administrativo
 */
export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization')
    const adminSession = verifyAdminSessionToken(authHeader)
    if (!adminSession.valid) {
      return Response.json({ success: false, message: 'Acesso não autorizado ao painel.' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page     = Math.max(1, parseInt(searchParams.get('page')  || '1',  10))
    const limit    = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '15', 10)))
    const category = searchParams.get('category') || 'all'
    const status   = searchParams.get('status')   || 'all'
    const search   = searchParams.get('search')?.toLowerCase().trim() || ''
    const priority = searchParams.get('priority') || 'all'

    // D-WS03: o gateway não conhece o parâmetro 'priority' — se mandarmos, é
    // silenciosamente ignorado e o select "Alta prioridade" não filtrava nada.
    // Quando acionado, lemos a base completa (mesmo padrão do /export) e
    // paginamos localmente, sobre a flag derivada em itemToRecord.
    if (priority === 'high') {
      const all = await readFeedbacks()
      const filtered = all.filter((i) => i.isHighPriority)
      const start = (page - 1) * limit
      const paged = filtered.slice(start, start + limit)

      // KPIs recalculados sobre o conjunto filtrado, para não contradizer a
      // lista da tela (antes os números vinham do gateway, sem filtro).
      return Response.json({
        success: true,
        data: paged,
        pagination: {
          page,
          limit,
          total: filtered.length,
          totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
        },
        outbreakAlert: await currentOutbreakAlert(all),
        stats: computeStats(filtered),
      })
    }

    const res = await listFeedback({ page, limit, category, status, search })

    // Os KPIs já vêm agregados do gateway (COUNT(*) FILTER sobre a mesma
    // base filtrada). Calcular aqui seria duplicar a lógica — e contaria
    // só a página atual, subestimando os totais do painel.
    return Response.json({
      success: true,
      data: res.data.map(itemToRecord),
      pagination: {
        page: res.pagination.page,
        limit: res.pagination.limit,
        total: res.pagination.total,
        totalPages: res.pagination.totalPages,
      },
      outbreakAlert: await currentOutbreakAlert(),
      stats: res.stats ?? null,
    })
  } catch (error: unknown) {
    // Gateway fora do ar ou token ruim: 502, não 500 — é problema upstream.
    const msg = getErrorMessage(error)
    const upstream = /Gateway (\d{3})/.exec(msg)
    const code = upstream ? parseInt(upstream[1], 10) : 502
    return Response.json(
      { success: false, message: `Serviço indisponível: ${msg.slice(0, 180)}` },
      { status: code >= 400 && code < 600 ? code : 502 }
    )
  }
}

const ALLOWED_CATEGORIES = new Set([
  'sugestao', 'suggestion',
  'bug',
  'passos', 'steps',
  'exames', 'exams',
  'geral', 'outro', 'outros'
])

/**
 * POST /api/feedback — Cria novo feedback (chamado pelo app mobile / PWA)
 *
 * D-WS1: o POST ainda NÃO vai ao gateway. A tabela 'feedbacks' dele não tem
 * as colunas screenshot_base64/is_high_priority (Frente 3 pendente), então
 * enviar pra lá agora = perder o print e a prioridade. Mantemos a gravação
 * local até a migration 014; a leitura já é unificada.
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    if (await isIpBlocked(ip)) {
      return Response.json({ success: false, message: 'Acesso bloqueado.' }, { status: 403 })
    }
    await recordHit(ip, '/api/feedback').catch(() => {})
    const rateCheck = checkRateLimit(`feedback_${ip}`, 20, 60000)
    if (!rateCheck.allowed) {
      return Response.json({ success: false, message: 'Muitas tentativas. Aguarde 1 minuto.' }, { status: 429 })
    }

    // db.ts só permanece importado para ESTE caminho de escrita (D-WS1).
    const { pool, initDatabase } = await import('@/lib/db')
    let dbReady = false
    if (!dbReady) { await initDatabase(); dbReady = true }

    const body = await request.json().catch(() => null)
    if (!body) {
      return Response.json({ success: false, message: 'Payload JSON inválido.' }, { status: 400 })
    }

    const {
      userId, userEmail, userName,
      category = 'sugestao', title, message,
      inputMethod = 'text', appVersion = '1.2.0',
      deviceInfo, screenshotBase64, screenshotUrl
    } = body

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return Response.json({ success: false, message: 'A mensagem não pode ser vazia.' }, { status: 400 })
    }
    if (message.length > 5000) {
      return Response.json({ success: false, message: 'A mensagem excede o limite máximo de 5.000 caracteres.' }, { status: 400 })
    }

    const cleanCategory = typeof category === 'string' ? category.toLowerCase().trim() : 'sugestao'
    const finalCategory = ALLOWED_CATEGORIES.has(cleanCategory) ? cleanCategory : 'sugestao'
    const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 200) : null
    const cleanUserId = typeof userId === 'string' ? userId.trim().slice(0, 128) : null
    const cleanEmail = typeof userEmail === 'string' ? userEmail.trim().slice(0, 255) : null
    const cleanName = typeof userName === 'string' ? userName.trim().slice(0, 255) : 'Usuário Braga Saúde'
    const cleanInputMethod = typeof inputMethod === 'string' ? inputMethod.trim().slice(0, 30) : 'text'
    const cleanAppVersion = typeof appVersion === 'string' ? appVersion.trim().slice(0, 20) : '1.2.0'
    const cleanDeviceInfo = typeof deviceInfo === 'string' ? deviceInfo.trim().slice(0, 500) : null

    let cleanScreenshot: string | null = null
    if (screenshotBase64 && typeof screenshotBase64 === 'string') {
      if (screenshotBase64.length > 400000) {
        return Response.json({ success: false, message: 'A captura de tela excede o limite permitido (máx 300KB).' }, { status: 400 })
      }
      if (!screenshotBase64.startsWith('data:image/jpeg;base64,') &&
          !screenshotBase64.startsWith('data:image/png;base64,') &&
          !screenshotBase64.startsWith('data:image/webp;base64,')) {
        return Response.json({ success: false, message: 'Formato de imagem inválido. Use JPEG, PNG ou WebP.' }, { status: 400 })
      }
      cleanScreenshot = screenshotBase64
    }

    const risk = checkCriticalRisk(message, cleanTitle)
    const crypto = await import('crypto')
    const id = `fb-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`

    await pool.query(
      `INSERT INTO feedback
        (id, user_id, user_email, user_name, category, title, message,
         input_method, app_version, device_info, screenshot_base64, screenshot_url,
         status, is_high_priority, risk_reason)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'novo',$13,$14)`,
      [
        id, cleanUserId, cleanEmail, cleanName,
        finalCategory, cleanTitle, message.trim(),
        cleanInputMethod, cleanAppVersion, cleanDeviceInfo,
        cleanScreenshot, typeof screenshotUrl === 'string' ? screenshotUrl.slice(0, 500) : null,
        risk.isHighPriority, risk.riskReason || null,
      ]
    )

    return Response.json({
      success: true,
      message: 'Feedback recebido com sucesso!',
      id,
    }, { status: 201 })
  } catch (error: unknown) {
    return Response.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}

const CRITICAL_TERMS = [
  'não abre', 'nao abre', 'zerou', 'travou', 'trava',
  'perdi meus dados', 'perdi dados', 'emergência', 'emergencia',
  'socorro', 'parou de funcionar', 'parou', 'erro grave',
  'tela preta', 'tela branca', 'não funciona', 'nao funciona',
  'queda', 'desmaiou'
]

function checkCriticalRisk(message: string, title?: string | null) {
  const combined = `${title || ''} ${message}`.toLowerCase()
  for (const term of CRITICAL_TERMS) {
    if (combined.includes(term)) {
      return { isHighPriority: true, riskReason: `Contém termo crítico: "${term}"` }
    }
  }
  return { isHighPriority: false, riskReason: null }
}

// ---- D-WS02: Detecção de surto / recorrência (>= 3 relatos da mesma
// categoria em 24h) -----------------------------------------------------

/**
 * Limiar e janela da detecção de surto, conforme o README do painel:
 * ">= 3 relatos da mesma categoria em 24h".
 */
const OUTBREAK_THRESHOLD = 3
const OUTBREAK_WINDOW_MS = 24 * 60 * 60 * 1000
/** Cache: a varredura lê a base via gateway; refazer a cada keystroke da
 * busca (debounce de 300ms na UI) seria impraticável. 5 min de TTL. */
const OUTBREAK_CACHE_MS = 5 * 60 * 1000

let outbreakCache: { at: number; alert: OutbreakAlert | null } | null = null

interface OutbreakAlert {
  message: string
  category: string
}

/** Mesmo vocabulário do <select> de categoria do FeedbackManager. */
const CATEGORY_LABELS: Record<string, string> = {
  sugestao: 'Ideia / Sugestão',
  passos: 'Passos / Sensores',
  exames: 'Exames / Laudos',
  bug: 'Problema / Bug',
  outro: 'Geral',
}

/** Agrupa os sinônimos de EN/PT que o gateway devolve. */
function normalizeCategory(raw: string): string {
  const c = raw.toLowerCase().trim()
  if (c === 'sugestao' || c === 'suggestion') return 'sugestao'
  if (c === 'passos' || c === 'steps') return 'passos'
  if (c === 'exames' || c === 'exams') return 'exames'
  if (c === 'bug') return 'bug'
  return 'outro'
}

/**
 * Varre a base completa (limite de segurança de 50 páginas no readFeedbacks)
 * e conta relatos por categoria dentro da janela de 24h. Falhas de rede ou
 * gateway são engolidas de propósito: o banner é bônus, a listagem é a
 * função crítica e não pode quebrar por causa dele.
 *
 * `items` evita uma segunda leitura completa quando o chamador já carregou a
 * base (ex.: caminho do filtro de prioridade).
 */
async function computeOutbreakAlert(items?: FeedbackRecord[]): Promise<OutbreakAlert | null> {
  const rows = items ?? (await readFeedbacks())
  const cutoff = Date.now() - OUTBREAK_WINDOW_MS
  const counts = new Map<string, number>()

  for (const it of rows) {
    const t = Date.parse(it.createdAt)
    if (Number.isNaN(t) || t < cutoff) continue
    const cat = normalizeCategory(it.category)
    counts.set(cat, (counts.get(cat) ?? 0) + 1)
  }

  // Desempate por contagem; em caso de empate, ordem estável do Map.
  let best: { cat: string; n: number } | null = null
  for (const [cat, n] of counts) {
    if (n >= OUTBREAK_THRESHOLD && (!best || n > best.n)) best = { cat, n }
  }
  if (!best) return null

  const label = CATEGORY_LABELS[best.cat] ?? best.cat
  return {
    message: `${best.n} relatos de "${label}" nas últimas 24h — tendência emergente.`,
    category: best.cat,
  }
}

/** Versão com cache do cálculo de surto. */
async function currentOutbreakAlert(items?: FeedbackRecord[]): Promise<OutbreakAlert | null> {
  const now = Date.now()
  if (!items && outbreakCache && now - outbreakCache.at < OUTBREAK_CACHE_MS) {
    return outbreakCache.alert
  }
  try {
    const alert = await computeOutbreakAlert(items)
    outbreakCache = { at: now, alert }
    return alert
  } catch (error: unknown) {
    // O banner de surto não pode derrubar a listagem principal.
    console.error('[Outbreak] Falha ao calcular surto:', getErrorMessage(error))
    return null
  }
}

/** KPIs recalculados no portal — usado só no caminho de filtro de prioridade. */
function computeStats(items: FeedbackRecord[]) {
  const by = (cat: string) =>
    items.filter((i) => normalizeCategory(i.category) === cat).length
  return {
    total: items.length,
    suggestions: by('sugestao'),
    bugs: by('bug'),
    steps: by('passos'),
    exams: by('exames'),
    highPriority: items.filter((i) => i.isHighPriority).length,
    pending: items.filter((i) => i.status === 'novo' || i.status === 'pending').length,
    investigating: items.filter((i) => i.status === 'investigando' || i.status === 'analyzed').length,
    resolved: items.filter((i) => i.status === 'resolvido_v1.2' || i.status === 'resolved').length,
  }
}

/**
 * PATCH /api/feedback — Atualiza status (exclusivo Admin autenticado)
 * D-WS1: agora delega ao gateway, que grava no vocabulário dele.
 */
export async function PATCH(request: Request) {
  try {
    const authHeader = request.headers.get('authorization')
    const adminSession = verifyAdminSessionToken(authHeader)
    if (!adminSession.valid) {
      return Response.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    if (!body || !body.id || !body.status) {
      return Response.json({ success: false, message: 'ID e status são obrigatórios.' }, { status: 400 })
    }

    const { id, status } = body
    const valid = ['novo', 'investigando', 'resolvido_v1.2', 'arquivado', 'pending', 'analyzed', 'resolved', 'archived']
    if (!valid.includes(status)) {
      return Response.json({ success: false, message: `Status inválido. Use: ${valid.join(', ')}` }, { status: 400 })
    }

    try {
      const res = await updateFeedbackStatus(id, status)
      // O gateway não devolve o registro completo; montamos o mínimo.
      return Response.json({
        success: true,
        message: 'Status atualizado com sucesso!',
        feedback: { id, status: res.status } as FeedbackRecord,
      })
    } catch (gwError: unknown) {
      const msg = getErrorMessage(gwError)
      const m = /Gateway (\d{3})/.exec(msg)
      const code = m ? parseInt(m[1], 10) : 502
      // 404 do gateway = feedback inexistente; repassa como 404.
      return Response.json(
        { success: false, message: msg.slice(0, 180) },
        { status: code === 404 ? 404 : code }
      )
    }
  } catch (error: unknown) {
    return Response.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}
