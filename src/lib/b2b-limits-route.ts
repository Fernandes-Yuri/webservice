import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { moderationFetch, ModerationError } from '@/lib/gateway'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ALLOWED_STATUS = new Set([
  'DRAFT',
  'PENDING_REVIEW',
  'CHANGES_REQUESTED',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
])
const ALLOWED_ACTIONS = new Set([
  'approve',
  'request_changes',
  'reject',
  'demote',
  'suspend',
  'toggle_ai',
  'update_limits',
])
const NOTE_REQUIRED_ACTIONS = new Set(['request_changes', 'reject', 'demote', 'suspend'])

function isIntInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}

export async function b2bLimitsRoute(
  request: Request,
  operation: 'limits' | 'programs' | 'program-review',
  programId?: string,
) {
  try {
    if (!process.env.SERVICE_TOKEN?.trim()) {
      throw new ModerationError(503, 'Serviço administrativo indisponível.')
    }
    const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
    if (!admin.valid || !admin.email) {
      throw new ModerationError(401, 'Acesso não autorizado.')
    }
    if (!['admin', 'superadmin'].includes(admin.role || '')) {
      throw new ModerationError(403, 'Permissão administrativa necessária.')
    }
    const ip = getClientIp(request)
    if (!checkRateLimit(`b2b_limits_${admin.email}_${ip}`, 40, 60000).allowed) {
      throw new ModerationError(429, 'Muitas tentativas. Aguarde 1 minuto.')
    }

    if (operation === 'limits') {
      if (request.method === 'GET') {
        const data = await moderationFetch(admin.email, '/api/admin/limits', { method: 'GET' })
        return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
      }
      if (request.method === 'PATCH') {
        const body = await request.json().catch(() => null)
        if (!body || typeof body !== 'object' || Array.isArray(body)) {
          throw new ModerationError(422, 'Corpo inválido.')
        }
        const {
          defaultClinicSeatLimit,
          b2cAiDailyQuota,
          b2bAiMonthlyPilotQuota,
          b2bAiDailyThreadLimit,
          b2bPilotMaxPrograms,
          b2bPilotOpen,
          reason,
        } = body as Record<string, unknown>

        if (!isIntInRange(defaultClinicSeatLimit, 1, 10000)) {
          throw new ModerationError(422, 'Limite padrão de vagas por clínica deve ser de 1 a 10000.')
        }
        if (!isIntInRange(b2cAiDailyQuota, 0, 5000)) {
          throw new ModerationError(422, 'Cota diária de IA pessoal deve ser de 0 a 5000.')
        }
        if (!isIntInRange(b2bAiMonthlyPilotQuota, 0, 100000)) {
          throw new ModerationError(422, 'Cota mensal padrão de IA B2B deve ser de 0 a 100000.')
        }
        if (!isIntInRange(b2bAiDailyThreadLimit, 1, 500)) {
          throw new ModerationError(422, 'Limite diário por conversa IA B2B deve ser de 1 a 500.')
        }
        if (b2bPilotMaxPrograms !== undefined && b2bPilotMaxPrograms !== null) {
          if (!isIntInRange(b2bPilotMaxPrograms, 1, 5000)) {
            throw new ModerationError(422, 'Limite de clínicas no piloto do site deve ser de 1 a 5000.')
          }
        }
        if (b2bPilotOpen !== undefined && b2bPilotOpen !== null && typeof b2bPilotOpen !== 'boolean') {
          throw new ModerationError(422, 'Status de abertura do piloto B2B inválido.')
        }
        let cleanReason: string | undefined
        if (reason !== undefined && reason !== null) {
          if (typeof reason !== 'string' || reason.trim().length > 300) {
            throw new ModerationError(422, 'Motivo deve ter no máximo 300 caracteres.')
          }
          cleanReason = reason.trim() || undefined
        }

        const payload = {
          defaultClinicSeatLimit,
          b2cAiDailyQuota,
          b2bAiMonthlyPilotQuota,
          b2bAiDailyThreadLimit,
          ...(typeof b2bPilotMaxPrograms === 'number' ? { b2bPilotMaxPrograms } : {}),
          ...(typeof b2bPilotOpen === 'boolean' ? { b2bPilotOpen } : {}),
          ...(cleanReason ? { reason: cleanReason } : {}),
        }
        const data = await moderationFetch(admin.email, '/api/admin/limits', {
          method: 'PATCH',
          body: JSON.stringify(payload),
        })
        return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
      }
      throw new ModerationError(405, 'Método não permitido.')
    }

    if (operation === 'programs') {
      if (request.method !== 'GET') {
        throw new ModerationError(405, 'Método não permitido.')
      }
      const query = new URL(request.url).searchParams
      const rawStatus = (query.get('status') || '').trim().toUpperCase()
      const limit = Number(query.get('limit') ?? 50)
      const offset = Number(query.get('offset') ?? 0)
      if (rawStatus && !ALLOWED_STATUS.has(rawStatus)) {
        throw new ModerationError(422, 'Status de programa inválido.')
      }
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200 || !Number.isSafeInteger(offset) || offset < 0) {
        throw new ModerationError(422, 'Paginação inválida.')
      }
      const params = new URLSearchParams({ limit: String(limit), offset: String(offset) })
      if (rawStatus) params.set('status', rawStatus)
      const data = await moderationFetch(admin.email, `/api/admin/b2b/programs?${params.toString()}`, {
        method: 'GET',
      })
      return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
    }

    if (request.method !== 'POST') {
      throw new ModerationError(405, 'Método não permitido.')
    }
    if (!programId || !UUID_RE.test(programId)) {
      throw new ModerationError(422, 'Identificador do programa inválido.')
    }
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new ModerationError(422, 'Corpo inválido.')
    }

    const record = body as Record<string, unknown>
    const action = typeof record.action === 'string' ? record.action.trim().toLowerCase() : ''
    if (!ALLOWED_ACTIONS.has(action)) {
      throw new ModerationError(422, 'Ação administrativa inválida.')
    }

    let cleanNote: string | undefined
    if (record.note !== undefined && record.note !== null) {
      if (typeof record.note !== 'string' || record.note.trim().length > 600) {
        throw new ModerationError(422, 'A mensagem deve ter no máximo 600 caracteres.')
      }
      cleanNote = record.note.trim() || undefined
    }
    if (NOTE_REQUIRED_ACTIONS.has(action) && (!cleanNote || cleanNote.length < 5)) {
      throw new ModerationError(422, 'Informe uma justificativa com pelo menos 5 caracteres.')
    }

    const payload: Record<string, unknown> = {
      action,
      reviewer: admin.email,
      ...(cleanNote ? { note: cleanNote } : {}),
    }

    let hasLimitMutation = false
    if (record.seatLimit !== undefined && record.seatLimit !== null) {
      if (!isIntInRange(record.seatLimit, 1, 10000)) {
        throw new ModerationError(422, 'Limite de vagas deve estar entre 1 e 10000.')
      }
      payload.seatLimit = record.seatLimit
      hasLimitMutation = true
    }
    if (record.invitePaused !== undefined) {
      if (typeof record.invitePaused !== 'boolean') {
        throw new ModerationError(422, 'Valor de pausa de convites inválido.')
      }
      payload.invitePaused = record.invitePaused
      hasLimitMutation = true
    }
    if (record.aiPaused !== undefined) {
      if (typeof record.aiPaused !== 'boolean') {
        throw new ModerationError(422, 'Valor de pausa de IA inválido.')
      }
      payload.aiPaused = record.aiPaused
      hasLimitMutation = true
    }
    if (record.clearAiMonthlyQuotaOverride === true || record.aiMonthlyQuotaOverride === null) {
      payload.clearAiMonthlyQuotaOverride = true
      hasLimitMutation = true
    } else if (record.aiMonthlyQuotaOverride !== undefined) {
      if (!isIntInRange(record.aiMonthlyQuotaOverride, 0, 100000)) {
        throw new ModerationError(422, 'Cota mensal de IA do programa deve estar entre 0 e 100000.')
      }
      payload.aiMonthlyQuotaOverride = record.aiMonthlyQuotaOverride
      hasLimitMutation = true
    }

    if (action === 'update_limits' && !hasLimitMutation) {
      throw new ModerationError(422, 'Informe ao menos um limite ou controle para atualizar.')
    }

    const data = await moderationFetch(admin.email, `/api/admin/b2b/programs/${programId}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    })
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        detail: error instanceof ModerationError ? error.message : 'Serviço administrativo indisponível.',
      },
      {
        status: error instanceof ModerationError ? error.status : 503,
        headers: { 'Cache-Control': 'no-store' },
      },
    )
  }
}
