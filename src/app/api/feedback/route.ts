import { getErrorMessage } from '@/lib/api-utils'
import {
  listFeedback,
  updateFeedbackStatus,
  replyFeedback,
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
 * Obs: a tabela 'feedbacks' do gateway não carrega screenshot/prioridade
 * (só o 'feedback' singular tinha). A Frente 3 (migration 014) pode adding
 * essas colunas; até lá exportamos null — o painel mostra "sem print".
 */
function itemToRecord(item: FeedbackItem): FeedbackRecord {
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
    isHighPriority: false,
    riskReason: null,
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

    const res = await listFeedback({ page, limit, category, status, search })

    // KPIs gerais: o gateway só devolve a página; para stats agregados
    // puxamos a contagem total da paginação. Surto/24h virá das métricas.
    const total = res.pagination.total
    const stats = {
      total,
      suggestions: 0,
      bugs: 0,
      steps: 0,
      exams: 0,
      highPriority: 0,
      pending: 0,
      investigating: 0,
      resolved: 0,
    }
    for (const i of res.data) {
      if (['sugestao', 'suggestion'].includes(i.category)) stats.suggestions++
      if (i.category === 'bug') stats.bugs++
      if (i.category === 'passos') stats.steps++
      if (i.category === 'exames') stats.exams++
      if (['novo', 'pending'].includes(i.status)) stats.pending++
      if (['investigando', 'analyzed'].includes(i.status)) stats.investigating++
      if (['resolvido_v1.2', 'resolved'].includes(i.status)) stats.resolved++
    }

    return Response.json({
      success: true,
      data: res.data.map(itemToRecord),
      pagination: {
        page: res.pagination.page,
        limit: res.pagination.limit,
        total,
        totalPages: res.pagination.totalPages,
      },
      outbreakAlert: null,
      stats,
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

/**
 * POST /api/feedback/reply — Resposta da equipe pelo portal (D-WS1).
 * O gateway escreve em feedback_replies, a mesma tabela que o app lê.
 * Rota exposta separada para o painel; o app continua no endpoint do gateway.
 */
export async function replyRoute(request: Request) {
  try {
    const authHeader = request.headers.get('authorization')
    const adminSession = verifyAdminSessionToken(authHeader)
    if (!adminSession.valid) {
      return Response.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
    }
    const body = await request.json().catch(() => null)
    if (!body || !body.id || !body.body) {
      return Response.json({ success: false, message: 'ID e corpo são obrigatórios.' }, { status: 400 })
    }
    const res = await replyFeedback(body.id, String(body.body), body.author)
    return Response.json({ success: true, id: res.id, createdAt: res.createdAt })
  } catch (error: unknown) {
    const msg = getErrorMessage(error)
    const m = /Gateway (\d{3})/.exec(msg)
    const code = m ? parseInt(m[1], 10) : 502
    return Response.json({ success: false, message: msg.slice(0, 180) }, { status: code })
  }
}
