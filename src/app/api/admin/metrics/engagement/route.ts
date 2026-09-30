import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { getEngagementMetrics } from '@/lib/gateway'

/**
 * GET /api/admin/metrics/engagement — proxy server-side (ver comentario em
 * active-users): sessao admin verificada no portal, SERVICE_TOKEN so no
 * servidor.
 */
export async function GET(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) {
    return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  }
  try {
    const res = await getEngagementMetrics()
    return NextResponse.json(res)
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error)
    const m = /Gateway (\d{3})/.exec(msg)
    const code = m ? parseInt(m[1], 10) : 502
    return NextResponse.json({ success: false, message: msg.slice(0, 180) }, { status: code })
  }
}
