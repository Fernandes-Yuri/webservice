import { NextResponse } from 'next/server'
import { verifyTOTP } from '@/lib/totp'
import { generateAdminSessionToken } from '@/lib/adminAuth'
import { getErrorMessage } from '@/lib/api-utils'

import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'
import { verifyTurnstile, turnstileFail } from '@/lib/turnstile'

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    if (await isIpBlocked(ip)) {
      return NextResponse.json({ success: false, message: 'Acesso bloqueado.' }, { status: 403 })
    }
    await recordHit(ip, '/api/auth/2fa/verify').catch(() => {})
    const rateCheck = checkRateLimit(`2fa_${ip}`, 5, 60000)
    if (!rateCheck.allowed) {
      return NextResponse.json({
        success: false,
        message: 'Muitas tentativas consecutivas de verificação 2FA. Aguarde 1 minuto.'
      }, { status: 429 })
    }

    const { email, token, turnstileToken } = await request.json()

    if (!email || !token) {
      return NextResponse.json({ success: false, message: 'E-mail e código de 6 dígitos são obrigatórios.' }, { status: 400 })
    }

    if (!await verifyTurnstile(turnstileToken, ip)) {
      return NextResponse.json(turnstileFail(), { status: 403 })
    }

    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim()
    const adminTotpSecret = process.env.ADMIN_TOTP_SECRET

    // Se for o Usuário Pai
    if (adminEmail && email.toLowerCase().trim() === adminEmail) {
      if (!adminTotpSecret) {
        return NextResponse.json({
          success: false,
          message: 'Variável ADMIN_TOTP_SECRET não configurada no painel do servidor.'
        }, { status: 500 })
      }

      const isValid = verifyTOTP(token.trim(), adminTotpSecret)
      if (!isValid) {
        return NextResponse.json({
          success: false,
          message: 'Código do Google Authenticator inválido ou expirado. Verifique o horário do celular.'
        }, { status: 401 })
      }

      // Emite o token administrativo assinado digitalmente
      const adminToken = generateAdminSessionToken(email)

      return NextResponse.json({
        success: true,
        message: 'Segundo fator validado com sucesso!',
        token: adminToken
      })
    }

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}
