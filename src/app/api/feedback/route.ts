import { getErrorMessage } from '@/lib/api-utils'
import {
  createFeedback,
  listFeedback,
  updateFeedbackStatus,
} from '@/lib/gateway'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'
import { readFeedbacks, itemToRecord, type FeedbackRecord } from '@/lib/feedback'

/** Leituras administrativas usam SERVICE_TOKEN; envios preservam o token Firebase do titular. */

/**
 * GET /api/feedback — Lista feedbacks para o painel administrativo
 */
export async function GET(request: Request) {
  try {
    const authHeader = request.headers.get('authorization')
    const adminSession = await verifyAdminSessionToken(authHeader)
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
      const all = await readFeedbacks({ category, status, search })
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
 * POST /api/feedback — Cria novo feedback (chamado pelo app Android)
 *
 * D-WS1/T-13: delega a criação ao gateway via POST /api/sync/feedback,
 * que grava na tabela 'feedbacks' do gateway. O portal não tem tabela
 * local: `src/lib/db.ts` foi removido junto com o acesso direto à base.
 */
export async function POST(request: Request) {
  try {
    const authorization = request.headers.get('authorization') || ''
    if (!authorization.startsWith('Bearer ') || !authorization.slice(7).trim()) return Response.json({ success: false, message: 'Entre na sua conta para enviar o feedback.' }, { status: 401 })
    const ip = getClientIp(request)
    if (await isIpBlocked(ip)) return Response.json({ success: false, message: 'Acesso bloqueado.' }, { status: 403 })
    await recordHit(ip, '/api/feedback')
    if (!checkRateLimit(`feedback:${ip}`, 20, 60000).allowed) return Response.json({ success: false, message: 'Aguarde antes de tentar novamente.' }, { status: 429 })
    const body = await request.json().catch(() => null)
    if (!body || typeof body.id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.id) || typeof body.userId !== 'string') return Response.json({ success: false, message: 'Identificador estável e conta são obrigatórios.' }, { status: 400 })
    if (typeof body.message !== 'string' || !body.message.trim() || body.message.length > 1000) return Response.json({ success: false, message: 'A mensagem deve conter entre 1 e 1.000 caracteres.' }, { status: 400 })
    if (body.screenshotUrl) return Response.json({ success: false, message: 'Envie a captura em base64; URLs externas não são aceitas.' }, { status: 422 })
    if (body.screenshotBase64 && (typeof body.screenshotBase64 !== 'string' || body.screenshotBase64.length > 1400000)) return Response.json({ success: false, message: 'A captura deve ter até 1 MB.' }, { status: 422 })
    const category = typeof body.category === 'string' ? body.category.toLowerCase().trim() : 'sugestao'
    const result = await createFeedback({
      id: body.id, userId: body.userId, userEmail: typeof body.userEmail === 'string' ? body.userEmail : null,
      userName: typeof body.userName === 'string' ? body.userName : null,
      category: ALLOWED_CATEGORIES.has(category) ? category : 'sugestao',
      title: typeof body.title === 'string' ? body.title.trim().slice(0, 200) : null,
      message: body.message.trim(), inputMethod: typeof body.inputMethod === 'string' ? body.inputMethod : 'text',
      appVersion: typeof body.appVersion === 'string' ? body.appVersion : undefined,
      deviceInfo: typeof body.deviceInfo === 'string' ? body.deviceInfo : null,
      screenshotBase64: body.screenshotBase64 || null,
    }, authorization.slice(7).trim(), ip)
    return Response.json({ success: true, persisted: true, id: result.id, message: 'Feedback recebido com sucesso!' }, { status: 201 })
  } catch (error) {
    const message = getErrorMessage(error)
    const status = Number(/Gateway (\d{3})/.exec(message)?.[1]) || 502
    return Response.json({ success: false, message: message.slice(0, 180) }, { status })
  }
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
    const adminSession = await verifyAdminSessionToken(authHeader)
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
