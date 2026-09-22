import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { verifyTOTP } from '@/lib/totp'
import { generateAdminSessionToken } from '@/lib/adminAuth'

import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'
import { verifyTurnstile, turnstileFail } from '@/lib/turnstile'
import { adminRegister } from '@/lib/gateway'

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    if (await isIpBlocked(ip)) {
      return NextResponse.json({ success: false, message: 'Acesso bloqueado.' }, { status: 403 })
    }
    await recordHit(ip, '/api/auth/register').catch(() => {})
    const rateCheck = checkRateLimit(`register_${ip}`, 5, 60000)
    if (!rateCheck.allowed) {
      return NextResponse.json({
        success: false,
        message: 'Muitas tentativas consecutivas de cadastro. Aguarde 1 minuto.'
      }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ success: false, message: 'Payload inválido.' }, { status: 400 })
    }

    const { name, email, password, masterTotpCode, turnstileToken } = body

    // 1. Validações básicas de formato
    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return NextResponse.json({ success: false, message: 'O nome deve ter no mínimo 2 caracteres.' }, { status: 400 })
    }

    if (!email || typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return NextResponse.json({ success: false, message: 'Informe um endereço de e-mail válido.' }, { status: 400 })
    }

    if (!password || typeof password !== 'string' || password.length < 8) {
      return NextResponse.json({ success: false, message: 'A senha deve ter no mínimo 8 caracteres.' }, { status: 400 })
    }

    const cleanTotp = typeof masterTotpCode === 'string' ? masterTotpCode.trim().replace(/\D/g, '') : ''
    if (cleanTotp.length !== 6) {
      return NextResponse.json({
        success: false,
        message: 'O código de autorização do Google Authenticator deve conter 6 dígitos numéricos.'
      }, { status: 400 })
    }

    const ipForTs = getClientIp(request)
    if (!await verifyTurnstile(turnstileToken, ipForTs)) {
      return NextResponse.json(turnstileFail(), { status: 403 })
    }

    // O cadastro acontece no gateway (doc 12): ele valida o TOTP MASTER
    // (ADMIN_TOTP_SECRET), gera o hash bcrypt e grava no RDS. O portal nao
    // chega no RDS (privado, fora da VPC) — antes isso dava 500.
    const created = await adminRegister(
      String(name).trim(),
      String(email).trim().toLowerCase(),
      String(password),
      cleanTotp
    )

    if (!created) {
      return NextResponse.json({
        success: false,
        message: 'Não foi possível criar a conta. Verifique o código de autorização e tente novamente.'
      }, { status: 400 })
    }

    // Emissão do token de sessão administrativa (a secret fica no portal)
    const token = generateAdminSessionToken(created.email, 'admin')

    return NextResponse.json({
      success: true,
      message: 'Conta criada com sucesso! Acesso concedido.',
      token,
      user: created
    }, { status: 201 })
  } catch (error: unknown) {
    return NextResponse.json({
      success: false,
      message: getErrorMessage(error)
    }, { status: 500 })
  }
}
