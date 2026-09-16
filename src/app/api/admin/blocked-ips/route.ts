import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { banIp, unbanIp, listBans } from '@/lib/security'

function unauthorized() {
  return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
}

// GET /api/admin/blocked-ips — lista blacklist interna
export async function GET(request: Request) {
  const admin = verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()
  const bans = await listBans(200)
  return NextResponse.json({ success: true, data: bans })
}

// POST /api/admin/blocked-ips { ip, reason?, minutes? } — bane (minutes: null = permanente)
export async function POST(request: Request) {
  const admin = verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()
  const body = await request.json().catch(() => null)
  const ip = typeof body?.ip === 'string' ? body.ip.trim() : ''
  if (!ip) {
    return NextResponse.json({ success: false, message: 'IP obrigatório.' }, { status: 400 })
  }
  const minutes = body.minutes === null ? null : Math.max(1, Math.min(43200, Number(body.minutes) || 60))
  await banIp(ip, typeof body.reason === 'string' ? body.reason : `ban manual por ${admin.email}`, minutes)
  return NextResponse.json({ success: true, message: `IP ${ip} bloqueado.` })
}

// DELETE /api/admin/blocked-ips?ip=1.2.3.4 — remove da blacklist
export async function DELETE(request: Request) {
  const admin = verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()
  const ip = new URL(request.url).searchParams.get('ip')?.trim()
  if (!ip) {
    return NextResponse.json({ success: false, message: 'IP obrigatório.' }, { status: 400 })
  }
  await unbanIp(ip)
  return NextResponse.json({ success: true, message: `IP ${ip} liberado.` })
}
