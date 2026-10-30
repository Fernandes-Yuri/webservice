import { NextResponse } from 'next/server'
import { isIP } from 'node:net'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { moderationFetch, ModerationError } from '@/lib/gateway'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

const uidPattern = /^[A-Za-z0-9_-]{1,128}$/

export async function moderationRoute(request: Request, operation: 'ips' | 'check' | 'restriction' | 'user' | 'history' | 'delete' | 'activity' | 'events' | 'reports' | 'report-action', reportId?: string) {
  try {
    if (!process.env.SERVICE_TOKEN?.trim()) throw new ModerationError(503, 'Serviço administrativo indisponível.')
    const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
    if (!admin.valid || !admin.email) throw new ModerationError(401, 'Acesso não autorizado.')
    if (!['admin', 'superadmin'].includes(admin.role || '')) throw new ModerationError(403, 'Permissão administrativa necessária.')
    const ip = getClientIp(request)
    if (!checkRateLimit(`moderation_${admin.email}_${ip}`, operation === 'delete' ? 5 : 30, 60000).allowed)
      throw new ModerationError(429, 'Muitas tentativas. Aguarde 1 minuto.')
    const query = new URL(request.url).searchParams
    const body = request.method === 'POST' ? await request.json().catch(() => null) : null
    if (request.method === 'POST' && (!body || typeof body !== 'object')) throw new ModerationError(422, 'Corpo inválido.')
    const uid = request.method === 'POST' ? body?.userId : query.get('userId')
    const targetIp = request.method === 'POST' ? body?.ip : query.get('ip')
    if (operation === 'reports' || operation === 'report-action') {
      let path: string
      let payload: object | undefined
      if (operation === 'reports') {
        if (request.method !== 'GET') throw new ModerationError(405, 'Método não permitido.')
        const status = query.get('status') ?? 'pending'
        const limit = Number(query.get('limit') ?? 30)
        const offset = Number(query.get('offset') ?? 0)
        if (!['pending', 'dismissed', 'removed'].includes(status) || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger(offset) || offset < 0)
          throw new ModerationError(422, 'Filtro ou paginação inválida.')
        path = `/api/admin/social-reports?${new URLSearchParams({ status, limit: String(limit), offset: String(offset) })}`
      } else {
        if (request.method !== 'POST') throw new ModerationError(405, 'Método não permitido.')
        if (!reportId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(reportId) || !['dismiss', 'remove_post'].includes(body?.action))
          throw new ModerationError(422, 'Denúncia ou ação inválida.')
        path = `/api/admin/social-reports/${reportId}/action`
        payload = { action: body.action }
      }
      const data = await moderationFetch(admin.email, path, { method: request.method, ...(payload ? { body: JSON.stringify(payload) } : {}) })
      return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
    }
    if (operation === 'activity' || operation === 'events') {
      const minutes = Number(query.get('minutes') || 60)
      if (!Number.isInteger(minutes) || minutes < 15 || minutes > 1440) throw new ModerationError(422, 'Período deve ser de 15 a 1440 minutos.')
      const params = new URLSearchParams({ minutes: String(minutes), limit: '100' })
      if (operation === 'activity') {
        const group = query.get('groupBy') || 'ip'
        if (!['ip', 'uid'].includes(group)) throw new ModerationError(422, 'Agrupamento inválido.')
        params.set('groupBy', group)
      } else {
        if (uid !== null) {
          if (!uidPattern.test(uid)) throw new ModerationError(422, 'Use o UID da conta.')
          params.set('userId', uid)
        }
        if (targetIp !== null) {
          if (!isIP(targetIp)) throw new ModerationError(422, 'IP inválido.')
          params.set('ip', targetIp)
        }
      }
      const data = await moderationFetch(admin.email, `/api/admin/security-${operation === 'activity' ? 'activity' : 'events'}?${params}`, { method: 'GET' })
      return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
    }
    if (['restriction', 'user', 'delete'].includes(operation) || (operation === 'history' && uid !== null)) {
      if (typeof uid !== 'string' || !uidPattern.test(uid)) throw new ModerationError(422, 'Use o UID da conta.')
    }
    if (operation === 'check' || (operation === 'ips' && request.method !== 'GET') || (operation === 'history' && !uid)) {
      if (typeof targetIp !== 'string' || !isIP(targetIp)) throw new ModerationError(422, 'IP inválido.')
    }
    if (operation === 'history' && uid && targetIp) throw new ModerationError(422, 'Informe um UID ou um IP.')
    if (request.method === 'POST' && ['ips', 'restriction'].includes(operation)) {
      if (typeof body.reason !== 'string' || !body.reason.trim() || body.reason.length > 500) throw new ModerationError(422, 'Motivo obrigatório, de 1 a 500 caracteres.')
      const minutes = body.minutes ?? (operation === 'ips' ? 1440 : null)
      if (minutes !== null && (!Number.isInteger(minutes) || minutes < 1 || minutes > 43200)) throw new ModerationError(422, 'Duração deve ser de 1 a 43200 minutos.')
      if (operation === 'restriction' && !['read-only', 'no-sync', 'suspended'].includes(body.level)) throw new ModerationError(422, 'Nível inválido.')
    }
    if (operation === 'delete' && (body.confirmUid !== uid || body.acknowledged !== true)) throw new ModerationError(422, 'Confirme o UID e a ciência da exclusão.')
    let path: string
    if (operation === 'ips') path = request.method === 'GET' ? '/api/admin/blocked-ips?limit=200' : request.method === 'DELETE' ? `/api/admin/blocked-ips/${encodeURIComponent(targetIp)}` : '/api/admin/blocked-ips'
    else if (operation === 'check') path = `/api/admin/blocked-ips/check?ip=${encodeURIComponent(targetIp)}`
    else if (operation === 'restriction') path = request.method === 'DELETE' ? `/api/admin/user-restrictions/${encodeURIComponent(uid)}` : request.method === 'GET' ? `/api/admin/user-restrictions?userId=${encodeURIComponent(uid)}` : '/api/admin/user-restrictions'
    else if (operation === 'user') path = `/api/admin/user-moderation?userId=${encodeURIComponent(uid)}`
    else if (operation === 'history') path = `/api/admin/moderation-history?${uid ? `userId=${encodeURIComponent(uid)}` : `ip=${encodeURIComponent(targetIp)}`}`
    else path = '/api/admin/delete-user-data'
    const payload = operation === 'delete' ? { userId: uid } : body
    const data = await moderationFetch(admin.email, path, { method: request.method, ...(payload ? { body: JSON.stringify(payload) } : {}) })
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    return NextResponse.json({ success: false, detail: error instanceof ModerationError ? error.message : 'Serviço administrativo indisponível.' },
      { status: error instanceof ModerationError ? error.status : 503, headers: { 'Cache-Control': 'no-store' } })
  }
}
