import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { pool, initDatabase } from '@/lib/db'
import { verifyTOTP } from '@/lib/totp'
import { generateAdminSessionToken } from '@/lib/adminAuth'
import bcrypt from 'bcryptjs'
import crypto from 'crypto'

import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'
import { verifyTurnstile, turnstileFail } from '@/lib/turnstile'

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

    // 2. Validação do código TOTP Master (Google Authenticator)
    const adminTotpSecret = process.env.ADMIN_TOTP_SECRET
    if (!adminTotpSecret) {
      return NextResponse.json({
        success: false,
        message: 'Variável ADMIN_TOTP_SECRET não configurada no servidor.'
      }, { status: 500 })
    }

    const isTotpValid = verifyTOTP(cleanTotp, adminTotpSecret)
    if (!isTotpValid) {
      return NextResponse.json({
        success: false,
        message: 'Código de autorização do Google Authenticator inválido ou expirado. Verifique o horário do celular.'
      }, { status: 401 })
    }

    // 3. Inicialização e verificação de duplicidade no PostgreSQL
    await initDatabase()
    const cleanEmail = email.trim().toLowerCase()
    const cleanName = name.trim()

    const existingRes = await pool.query(
      'SELECT id FROM admin_users WHERE email = $1 LIMIT 1',
      [cleanEmail]
    )

    if (existingRes.rowCount && existingRes.rowCount > 0) {
      return NextResponse.json({
        success: false,
        message: 'Já existe um usuário cadastrado com este e-mail.'
      }, { status: 409 })
    }

    // 4. Hash seguro da senha com bcrypt (custo 12)
    const passwordHash = await bcrypt.hash(password, 12)
    const userId = `usr_${crypto.randomUUID()}`

    await pool.query(
      `INSERT INTO admin_users (id, email, password_hash, name, role, created_at, last_login_at)
       VALUES ($1, $2, $3, $4, 'admin', NOW(), NOW())`,
      [userId, cleanEmail, passwordHash, cleanName]
    )

    // 5. Emissão do token de sessão administrativa
    const token = generateAdminSessionToken(cleanEmail, 'admin')

    return NextResponse.json({
      success: true,
      message: 'Conta criada com sucesso! Acesso concedido.',
      token,
      user: {
        id: userId,
        name: cleanName,
        email: cleanEmail,
        role: 'admin'
      }
    }, { status: 201 })
  } catch (error: unknown) {
    return NextResponse.json({
      success: false,
      message: getErrorMessage(error)
    }, { status: 500 })
  }
}
