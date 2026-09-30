import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { getFeatureUsageMetrics } from '@/lib/gateway'

/**
 * GET /api/admin/metrics/feature-usage — proxy server-side (ver comentario
 * em active-users).
 */
export async function GET(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) {
    return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  }
  try {
    const raw = new URL(request.url).searchParams.get('days') || '30'
    const days = Math.max(1, Math.min(365, parseInt(raw, 10) || 30))
    const res = await getFeatureUsageMetrics(days)
    return NextResponse.json(res)
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error)
    const m = /Gateway (\d{3})/.exec(msg)
    const code = m ? parseInt(m[1], 10) : 502
    return NextResponse.json({ success: false, message: msg.slice(0, 180) }, { status: code })
  }
}
