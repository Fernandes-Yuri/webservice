import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { banIp, unbanIp } from '@/lib/security'
import { listBlockedIps } from '@/lib/gateway'

function unauthorized() {
  return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
}

// GET /api/admin/blocked-ips — lista a blocklist AUTORITATIVA do gateway.
// D-WS1: antes lia a tabela 'blocked_ips' (cópia divergente); agora lê
// 'security_blocked_ips' — a mesma que o middleware do gateway bloqueia.
export async function GET(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()
  try {
    const res = await listBlockedIps(200)
    // O portal espera a forma antiga (BlockEntry); mapeamos.
    const data = res.data.map((b) => ({
      ip: b.ip,
      reason: b.reason,
      auto_blocked: false,
      request_count: b.violations ?? 0,
      first_seen: b.createdAt,
      last_seen: b.createdAt,
      blocked_until: b.blockedUntil,
      created_at: b.createdAt,
    }))
    return NextResponse.json({ success: true, data })
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error)
    const m = /Gateway (\d{3})/.exec(msg)
    const code = m ? parseInt(m[1], 10) : 502
    return NextResponse.json(
      { success: false, message: msg.slice(0, 180) },
      { status: code }
    )
  }
}

export async function POST(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()
  const body = await request.json().catch(() => null)
  const ip = typeof body?.ip === 'string' ? body.ip.trim() : ''
  const minutes = body?.minutes === undefined ? 1440 : body.minutes
  if (!ip || !Number.isInteger(minutes) || minutes < 1 || minutes > 43200) return NextResponse.json({ success: false, message: 'IP e prazo entre 1 e 43200 minutos são obrigatórios.' }, { status: 400 })
  try {
    await banIp(ip, typeof body.reason === 'string' ? body.reason : `bloqueio manual por ${admin.email}`, minutes)
    return NextResponse.json({ success: true, message: `IP ${ip} bloqueado no gateway por ${minutes} minutos.` })
  } catch { return NextResponse.json({ success: false, message: 'Bloqueio não confirmado pelo gateway.' }, { status: 502 }) }
}
export async function DELETE(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()
  const ip = new URL(request.url).searchParams.get('ip')?.trim()
  if (!ip) return NextResponse.json({ success: false, message: 'IP obrigatório.' }, { status: 400 })
  try {
    await unbanIp(ip)
    return NextResponse.json({ success: true, message: `IP ${ip} liberado no gateway.` })
  } catch { return NextResponse.json({ success: false, message: 'Desbloqueio não confirmado pelo gateway.' }, { status: 502 }) }
}
