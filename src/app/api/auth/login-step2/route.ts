import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { pool, initDatabase } from '@/lib/db'
import { generateAdminSessionToken } from '@/lib/adminAuth'
import bcrypt from 'bcryptjs'

import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'
import { verifyTOTP, findRecoveryCodeIndex } from '@/lib/account-totp'

/**
 * D-WS4 — Segundo passo do login (2FA por conta).
 *
 * POST /api/auth/login-step2
 * body: { email, password, totpCode?, recoveryCode? }
 *
 * Reautentica a senha (o primeiro passo nao emitiu token algum) e valida o
 * segundo fator: o TOTP da conta OU um codigo de recuperacao de uso unico.
 * So entao o token de sessao e emitido.
 */
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    if (await isIpBlocked(ip)) {
      return NextResponse.json({ success: false, message: 'Acesso bloqueado.' }, { status: 403 })
    }
    await recordHit(ip, '/api/auth/login-step2').catch(() => {})
    const rateCheck = checkRateLimit(`login2_${ip}`, 5, 60000)
    if (!rateCheck.allowed) {
      return NextResponse.json({
        success: false,
        message: 'Muitas tentativas consecutivas. Aguarde 1 minuto antes de tentar novamente.'
      }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ success: false, message: 'Payload inválido.' }, { status: 400 })
    }

    const { email, password, totpCode, recoveryCode } = body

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
    const inputPassword = String(password).trim()

    await initDatabase()

    const dbUserRes = await pool.query(
      'SELECT id, email, password_hash, name, role, totp_enabled, totp_secret, totp_recovery_codes FROM admin_users WHERE email = $1 LIMIT 1',
      [inputEmail]
    )

    if (!dbUserRes.rowCount || dbUserRes.rowCount < 1) {
      return NextResponse.json({ success: false, message: 'Credenciais inválidas.' }, { status: 401 })
    }
    const user = dbUserRes.rows[0]

    // Reautentica a senha — ela so nao bastou no step 1.
    const isPasswordValid = await bcrypt.compare(inputPassword, user.password_hash)
    if (!isPasswordValid) {
      return NextResponse.json({ success: false, message: 'Credenciais inválidas.' }, { status: 401 })
    }

    if (!user.totp_enabled || !user.totp_secret) {
      return NextResponse.json({
        success: false,
        message: 'Autenticação em dois fatores não está ativa nesta conta.'
      }, { status: 400 })
    }

    if (cleanTotp.length === 6) {
      // Segundo fator: TOTP da conta (+/- 1 janela de 30s).
      if (!verifyTOTP(cleanTotp, user.totp_secret)) {
        return NextResponse.json({
          success: false,
          message: 'Código do autenticador inválido ou expirado. Verifique o horário do celular.'
        }, { status: 401 })
      }
    } else {
      // Segundo fator alternativo: codigo de recuperacao de USO UNICO.
      const hashes: string[] = Array.isArray(user.totp_recovery_codes) ? user.totp_recovery_codes : []
      if (hashes.length === 0) {
        return NextResponse.json({
          success: false,
          message: 'Não há códigos de recuperação disponíveis para esta conta.'
        }, { status: 401 })
      }
      const idx = await findRecoveryCodeIndex(cleanRecovery, hashes)
      if (idx < 0) {
        return NextResponse.json({ success: false, message: 'Código de recuperação inválido.' }, { status: 401 })
      }
      const remaining = hashes.filter((_, i) => i !== idx)
      await pool.query(
        'UPDATE admin_users SET totp_recovery_codes = $2 WHERE id = $1',
        [user.id, remaining]
      ).catch(() => {})
    }

    await pool.query(
      'UPDATE admin_users SET last_login_at = NOW() WHERE id = $1',
      [user.id]
    ).catch(() => {})

    const token = generateAdminSessionToken(user.email, user.role || 'admin')

    return NextResponse.json({
      success: true,
      message: 'Login realizado com sucesso!',
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role
      }
    })
  } catch (error: unknown) {
    return NextResponse.json({
      success: false,
      message: getErrorMessage(error)
    }, { status: 500 })
  }
}
