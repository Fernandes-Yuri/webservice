import { getErrorMessage } from '@/lib/api-utils'
import { pool, initDatabase } from '@/lib/db'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'
import crypto from 'crypto'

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

// Garante que a tabela existe ao iniciar
let dbReady = false
async function ensureDb() {
  if (!dbReady) {
    await initDatabase()
    dbReady = true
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

// Mapeia linha do banco para o formato da API
function rowToRecord(row: Record<string, unknown>): FeedbackRecord {
  return {
    id: row.id as string,
    userId: row.user_id as string | null,
    userEmail: row.user_email as string | null,
    userName: row.user_name as string | null,
    category: row.category as string,
    title: row.title as string | null,
    message: row.message as string,
    inputMethod: row.input_method as string | null,
    appVersion: row.app_version as string | null,
    deviceInfo: row.device_info as string | null,
    // AUD-WS09: o export nunca carrega o binário do print; quando a coluna
    // vem como flag (has_screenshot_base64), transformamos em marcador.
    screenshotBase64:
      (row.has_screenshot_base64 as boolean)
        ? '[print omitido no export]'
        : (row.screenshot_base64 as string | null),
    screenshotUrl: row.screenshot_url as string | null,
    status: row.status as string,
    isHighPriority: row.is_high_priority as boolean,
    riskReason: row.risk_reason as string | null,
    createdAt: (row.created_at as Date).toISOString(),
    updatedAt: row.updated_at ? (row.updated_at as Date).toISOString() : null,
  }
}

/**
 * Lê feedbacks do PostgreSQL — mantido para compatibilidade com /api/feedback/export
 *
 * AUD-WS09: antes era SELECT * — puxava screenshot_base64 (PNG/JPEG inteiros,
 * potencialmente MB por linha) de TODOS os feedbacks de uma vez. Na instância
 * de 512 MiB do App Hosting isso causava OOM em qualquer export com prints.
 * O export só precisa saber SE existe print, não o conteúdo dele.
 */
export async function readFeedbacks(): Promise<FeedbackRecord[]> {
  await ensureDb()
  const res = await pool.query(
    `SELECT id, user_id, user_email, user_name, category, title, message,
            input_method, app_version, device_info, status,
            is_high_priority, risk_reason, created_at,
            (screenshot_base64 IS NOT NULL) AS has_screenshot_base64,
            screenshot_url
     FROM feedback ORDER BY created_at DESC`
  )
  return res.rows.map(rowToRecord)
}

/**
 * GET /api/feedback — Lista feedbacks para o painel administrativo
 */
export async function GET(request: Request) {
  try {
    await ensureDb()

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
    const priority = searchParams.get('priority') || 'all'
    const search   = searchParams.get('search')?.toLowerCase().trim() || ''

    // --- Build WHERE clauses ---
    const conditions: string[] = []
    const values: unknown[]    = []
    let   idx = 1

    if (category !== 'all') {
      conditions.push(`LOWER(category) = $${idx++}`)
      values.push(category.toLowerCase())
    }

    if (status !== 'all') {
      const statusMap: Record<string, string[]> = {
        novo:            ['novo', 'pending'],
        investigando:    ['investigando', 'analyzed'],
        'resolvido_v1.2':['resolvido_v1.2', 'resolved'],
        arquivado:       ['arquivado', 'archived'],
      }
      const mapped = statusMap[status] || [status]
      conditions.push(`LOWER(status) = ANY($${idx++}::text[])`)
      values.push(mapped)
    }

    if (priority === 'high') {
      conditions.push(`is_high_priority = TRUE`)
    }

    if (search) {
      // AUD-WS(B): LIKE trata % e _ do input como CURINGAS — buscar "100%"
      // casava com todas as linhas. Escapa antes de envolver em %...%.
      const escaped = search.replace(/[%_\\]/g, '\\$&')
      conditions.push(`(
        LOWER(message)     LIKE $${idx}   OR
        LOWER(title)       LIKE $${idx}   OR
        LOWER(user_name)   LIKE $${idx}   OR
        LOWER(user_email)  LIKE $${idx}   OR
        LOWER(device_info) LIKE $${idx}
      )`)
      values.push(`%${escaped}%`)
      idx++
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    // --- Total de registros filtrados ---
    const countRes = await pool.query(
      `SELECT COUNT(*) FROM feedback ${whereClause}`,
      values
    )
    const total      = parseInt(countRes.rows[0].count, 10)
    const totalPages = Math.max(1, Math.ceil(total / limit))
    const offset     = (page - 1) * limit

    // --- Registros paginados ---
    // AUD-WS(M): antes era SELECT * — puxava screenshot_base64 (PNG/JPEG
    // inteiros, potencialmente MB por linha) de CADA item do listagem. A
    // coluna só precisa saber SE existe (mesma lógica do export/readFeedbacks).
    const itemsRes = await pool.query(
      `SELECT id, user_id, user_email, user_name, category, title, message,
              input_method, app_version, device_info, status,
              is_high_priority, risk_reason, created_at, updated_at,
              (screenshot_base64 IS NOT NULL) AS has_screenshot_base64,
              screenshot_url
       FROM feedback ${whereClause}
       ORDER BY is_high_priority DESC, created_at DESC
       LIMIT $${idx++} OFFSET $${idx++}`,
      [...values, limit, offset]
    )
    const items = itemsRes.rows.map(rowToRecord)

    // --- KPIs gerais (sem filtro de status/categoria) ---
    const allRes = await pool.query('SELECT status, category, is_high_priority FROM feedback')
    const all = allRes.rows
    const stats = {
      total:        all.length,
      suggestions:  all.filter(r => ['sugestao','suggestion'].includes(r.category)).length,
      bugs:         all.filter(r => r.category === 'bug').length,
      steps:        all.filter(r => r.category === 'passos').length,
      exams:        all.filter(r => r.category === 'exames').length,
      highPriority: all.filter(r => r.is_high_priority).length,
      pending:      all.filter(r => ['novo','pending'].includes(r.status)).length,
      investigating:all.filter(r => ['investigando','analyzed'].includes(r.status)).length,
      resolved:     all.filter(r => ['resolvido_v1.2','resolved'].includes(r.status)).length,
    }

    // --- Detecção de surto nas últimas 24h ---
    const outbreakRes = await pool.query(
      `SELECT category, COUNT(*) as cnt FROM feedback
       WHERE created_at >= NOW() - INTERVAL '24 hours'
       GROUP BY category ORDER BY cnt DESC LIMIT 1`
    )
    let outbreakAlert = null
    if (outbreakRes.rows.length > 0 && parseInt(outbreakRes.rows[0].cnt, 10) >= 3) {
      const cat = outbreakRes.rows[0].category
      const catName = cat === 'passos' ? 'Passos / Sensores' : cat === 'bug' ? 'Bugs / Falhas' : cat === 'exames' ? 'Exames / Laudos' : cat
      outbreakAlert = {
        category: cat,
        count: parseInt(outbreakRes.rows[0].cnt, 10),
        message: `⚠️ Alerta de Tendência: ${outbreakRes.rows[0].cnt} relatos sobre "${catName}" nas últimas 24h!`
      }
    }

    return Response.json({
      success: true,
      data: items,
      pagination: { page, limit, total, totalPages },
      outbreakAlert,
      stats,
    })
  } catch (error: unknown) {
    return Response.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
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
 * Blindado contra DoS, XSS e payload inflado.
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

    await ensureDb()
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

    // Validação de mensagem (obrigatória, máx 5.000 chars)
    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return Response.json({ success: false, message: 'A mensagem não pode estar vazia.' }, { status: 400 })
    }
    if (message.length > 5000) {
      return Response.json({ success: false, message: 'A mensagem excede o limite máximo de 5.000 caracteres.' }, { status: 400 })
    }

    // Validação de categoria contra allowlist
    const cleanCategory = typeof category === 'string' ? category.toLowerCase().trim() : 'sugestao'
    const finalCategory = ALLOWED_CATEGORIES.has(cleanCategory) ? cleanCategory : 'sugestao'

    // Validação de título (máx 200 chars)
    const cleanTitle = typeof title === 'string' ? title.trim().slice(0, 200) : null

    // Sanitização e limitação de metadados
    const cleanUserId = typeof userId === 'string' ? userId.trim().slice(0, 128) : null
    const cleanEmail = typeof userEmail === 'string' ? userEmail.trim().slice(0, 255) : null
    const cleanName = typeof userName === 'string' ? userName.trim().slice(0, 255) : 'Usuário Braga Saúde'
    const cleanInputMethod = typeof inputMethod === 'string' ? inputMethod.trim().slice(0, 30) : 'text'
    const cleanAppVersion = typeof appVersion === 'string' ? appVersion.trim().slice(0, 20) : '1.2.0'
    const cleanDeviceInfo = typeof deviceInfo === 'string' ? deviceInfo.trim().slice(0, 500) : null

    // Validação de screenshotBase64 (máx 300KB em base64 ~ 400.000 caracteres, apenas jpeg/png/webp)
    let cleanScreenshot: string | null = null
    if (screenshotBase64 && typeof screenshotBase64 === 'string') {
      if (screenshotBase64.length > 400000) {
        return Response.json({ success: false, message: 'A captura de tela excede o limite permitido (máx 300KB).' }, { status: 400 })
      }
      // Validação estrita de formato de imagem base64 (impede SVG, javascript: ou HTML injetado)
      if (!screenshotBase64.startsWith('data:image/jpeg;base64,') &&
          !screenshotBase64.startsWith('data:image/png;base64,') &&
          !screenshotBase64.startsWith('data:image/webp;base64,')) {
        return Response.json({ success: false, message: 'Formato de imagem inválido. Use JPEG, PNG ou WebP.' }, { status: 400 })
      }
      cleanScreenshot = screenshotBase64
    }

    const risk = checkCriticalRisk(message, cleanTitle)
    const id   = `fb-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`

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

/**
 * PATCH /api/feedback — Atualiza status de um feedback (exclusivo para Admin autenticado)
 */
export async function PATCH(request: Request) {
  try {
    await ensureDb()
    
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
    const valid = ['novo','investigando','resolvido_v1.2','arquivado','pending','analyzed','resolved','archived']
    if (!valid.includes(status)) {
      return Response.json({ success: false, message: `Status inválido. Use: ${valid.join(', ')}` }, { status: 400 })
    }

    const checkRes = await pool.query(`SELECT id FROM feedback WHERE id = $1`, [id])
    if (checkRes.rowCount === 0) {
      return Response.json({ success: false, message: 'Feedback não encontrado.' }, { status: 404 })
    }

    const res = await pool.query(
      `UPDATE feedback SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
      [status, id]
    )
    
    return Response.json({ success: true, message: 'Status atualizado com sucesso!', feedback: rowToRecord(res.rows[0]) })
  } catch (error: unknown) {
    return Response.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}
