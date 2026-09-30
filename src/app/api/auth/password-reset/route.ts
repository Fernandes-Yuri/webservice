import { NextResponse } from 'next/server'
import { resetAdminPassword } from '@/lib/gateway'
import { verifyNativeChallenge, challengeFailure } from '@/lib/native-antibot'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

export async function POST(request: Request) {
  if (!checkRateLimit(`reset:${getClientIp(request)}`, 5, 60000).allowed) {
    return NextResponse.json({ success: false, message: 'Muitas tentativas. Aguarde um minuto.' }, { status: 429 })
  }
  const body = await request.json().catch(() => null)
  if (typeof body?.email !== 'string' || body.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ||
      typeof body.password !== 'string' || body.password.length < 8 || Buffer.byteLength(body.password, 'utf8') > 72 ||
      typeof body.masterTotpCode !== 'string' || !/^\d{6}$/.test(body.masterTotpCode)) {
    return NextResponse.json({ success: false, message: 'Informe e-mail válido, senha com 8 caracteres (até 72 bytes) e os 6 dígitos do código mestre.' }, { status: 400 })
  }
  if (!await verifyNativeChallenge(body.antiBot, 'reset')) {
    return NextResponse.json(challengeFailure, { status: 403 })
  }
  try {
    const result = await resetAdminPassword(body.email.trim().toLowerCase(), body.password, body.masterTotpCode)
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ success: false, message: 'Não foi possível recuperar a senha. Verifique o código mestre; se já o utilizou, aguarde o próximo código.' }, { status: 400 })
  }
}
