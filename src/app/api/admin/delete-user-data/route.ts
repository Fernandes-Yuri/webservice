import { NextRequest, NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { deleteUserData } from '@/lib/gateway'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'

export async function POST(request: NextRequest) {
  try {
    const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
    if (!admin.valid || !admin.email || !['admin', 'superadmin'].includes(admin.role || '')) {
      return NextResponse.json({ success: false, error: 'Sessão administrativa válida necessária.' }, { status: 401 })
    }
    const ip = getClientIp(request)
    if (await isIpBlocked(ip)) return NextResponse.json({ success: false, error: 'Acesso bloqueado.' }, { status: 403 })
    await recordHit(ip, '/api/admin/delete-user-data')
    if (!checkRateLimit(`delete:${admin.email}:${ip}`, 5, 60000).allowed) return NextResponse.json({ success: false, error: 'Aguarde antes de tentar novamente.' }, { status: 429 })
    const body = await request.json().catch(() => null)
    if (typeof body?.userId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(body.userId)) return NextResponse.json({ success: false, error: 'Identificador de conta inválido.' }, { status: 400 })
    const result = await deleteUserData(body.userId, admin.email)
    return NextResponse.json(result, { status: result.storageCleanupPending ? 202 : 200 })
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha no gateway.'
    const status = Number(/Gateway (\d{3})/.exec(message)?.[1]) || 502
    return NextResponse.json({ success: false, error: message.slice(0, 180) }, { status })
  }
}
