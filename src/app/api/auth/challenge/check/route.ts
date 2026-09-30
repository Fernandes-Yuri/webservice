import { NextResponse } from 'next/server'
import { challengeBinding, ChallengePurpose } from '@/lib/native-antibot'
import { nativeChallenge } from '@/lib/gateway'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

/**
 * POST /api/auth/challenge/check
 * body: { id, answer, purpose }
 *
 * Avalia a posicao do slider no instante em que o operador SOLTA. O gateway
 * consome o desafio em qualquer tentativa: precisao >= 92% marca a linha
 * como resolvida; soltar fora invalida e o cliente gera outro desafio.
 */
export async function POST(request: Request) {
  if (!checkRateLimit(`challenge_check:${getClientIp(request)}`, 20, 60000).allowed) {
    return NextResponse.json({ success: false, message: 'Aguarde antes de tentar novamente.' }, { status: 429 })
  }
  const body = await request.json().catch(() => null)
  const { id, answer, purpose } = body ?? {}
  if (typeof id !== 'string' || !/^[a-f0-9]{32}$/.test(id)
    || typeof answer !== 'number' || !Number.isInteger(answer) || answer < 0 || answer > 260
    || !['login', 'register', 'reset'].includes(purpose as string)) {
    return NextResponse.json({ success: false, message: 'Tentativa inválida.' }, { status: 400 })
  }
  const binding = await challengeBinding()
  if (!binding) {
    return NextResponse.json({ success: false, message: 'Desafio expirado. Gere outro.' }, { status: 403 })
  }
  try {
    const result = await nativeChallenge('check', { id, binding, purpose: purpose as ChallengePurpose, answer })
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ success: false, message: 'Não foi possível verificar o desafio.' }, { status: 503 })
  }
}
