import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { generateAdminSessionToken } from '@/lib/adminAuth'
import { loginStep2 } from '@/lib/gateway'
import { verifyNativeChallenge, challengeFailure } from '@/lib/native-antibot'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

/**
 * D-WS4 — Segundo passo do login (2FA por conta).
 *
 * POST /api/auth/login-step2
 * body: { email, password, totpCode?, recoveryCode? }
 *
 * Reautentica a senha (o primeiro passo nao emitiu token algum) e valida o
 * segundo fator: o TOTP da conta OU um codigo de recuperacao de uso unico.
 * So entao o token de sessao e emitido.
 *
 * Migrado para gateway (T-08): o pool.query() foi substituido por chamada
 * ao gateway via gatewayFetch.
 */
export async function POST(request: Request) {
  try {
    if (!checkRateLimit(`login2:${getClientIp(request)}`, 5, 60000).allowed) {
      return NextResponse.json({ success: false, message: 'Muitas tentativas. Aguarde um minuto.' }, { status: 429 })
    }
    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ success: false, message: 'Payload inválido.' }, { status: 400 })
    }

    const { email, password, totpCode, recoveryCode, antiBot } = body

    if (!await verifyNativeChallenge(antiBot, 'login')) {
      return NextResponse.json(challengeFailure, { status: 403 })
    }

    if (!email || !password) {
      return NextResponse.json({ success: false, message: 'E-mail e senha são obrigatórios.' }, { status: 400 })
    }

    const cleanTotp = typeof totpCode === 'string' ? String(totpCode).trim().replace(/\D/g, '') : ''
    const cleanRecovery = typeof recoveryCode === 'string' ? String(recoveryCode).trim() : ''
    if (cleanTotp.length !== 6 && !cleanRecovery) {
      return NextResponse.json({
        success: false,
        message: 'Informe o código de 6 dígitos do autenticador ou um código de recuperação.'
      }, { status: 400 })
    }

    const inputEmail = String(email).toLowerCase().trim()
    const inputPassword = String(password)

    // Chama o gateway: valida credenciais + TOTP + consome recovery code se aplicavel
    const user = await loginStep2(inputEmail, inputPassword, cleanTotp, cleanRecovery)
    if (!user) {
      return NextResponse.json({ success: false, message: 'Credenciais inválidas.' }, { status: 401 })
    }

    const token = generateAdminSessionToken(user.email, user.role as 'superadmin' | 'admin', user.session_version)

    return NextResponse.json({
      success: true,
      message: 'Login realizado com sucesso!',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      }
    })
  } catch (error: unknown) {
    return NextResponse.json({
      success: false,
      message: getErrorMessage(error)
    }, { status: 500 })
  }
}
