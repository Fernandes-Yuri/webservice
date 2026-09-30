import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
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

// POST e DELETE continuam locais por enquanto: o gateway ainda não expõe
// ban/unban de IP (só leitura). Banir pelo portal grava na tabela local;
// o middleware do gateway usa security_blocked_ips — sincronia fica como
// pendência de D-WS2. Por isso o aviso abaixo é explícito na resposta.
export async function POST(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()
  const body = await request.json().catch(() => null)
  const ip = typeof body?.ip === 'string' ? body.ip.trim() : ''
  if (!ip) {
    return NextResponse.json({ success: false, message: 'IP obrigatório.' }, { status: 400 })
  }
  // Mantém o comportamento local de ban (security.ts grava em blocked_ips).
  const { banIp } = await import('@/lib/security')
  const minutes = body.minutes === null ? null : Math.max(1, Math.min(43200, Number(body.minutes) || 60))
  await banIp(ip, typeof body.reason === 'string' ? body.reason : `ban manual por ${admin.email}`, minutes)
  return NextResponse.json({
    success: true,
    message: `IP ${ip} bloqueado localmente. Sincronização com o gateway pendente (D-WS2).`,
  })
}

export async function DELETE(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()
  const ip = new URL(request.url).searchParams.get('ip')?.trim()
  if (!ip) {
    return NextResponse.json({ success: false, message: 'IP obrigatório.' }, { status: 400 })
  }
  const { unbanIp } = await import('@/lib/security')
  await unbanIp(ip)
  return NextResponse.json({
    success: true,
    message: `IP ${ip} liberado localmente. Sincronização com o gateway pendente (D-WS2).`,
  })
}
