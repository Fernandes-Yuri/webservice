import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { getActiveUsersMetrics } from '@/lib/gateway'

/**
 * GET /api/admin/metrics/active-users
 *
 * Proxy server-side do gateway. O browser nunca chama o gateway diretamente:
 * a sessao admin e verificada AQUI (HMAC), e so entao o portal, no servidor,
 * usa o SERVICE_TOKEN. Assim o token de servico nunca chega ao cliente.
 */
export async function GET(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) {
    return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  }
  try {
    const raw = new URL(request.url).searchParams.get('days') || '7'
    const days = Math.max(1, Math.min(90, parseInt(raw, 10) || 7))
    const res = await getActiveUsersMetrics(days)
    return NextResponse.json(res)
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error)
    const m = /Gateway (\d{3})/.exec(msg)
    const code = m ? parseInt(m[1], 10) : 502
    return NextResponse.json({ success: false, message: msg.slice(0, 180) }, { status: code })
  }
}
