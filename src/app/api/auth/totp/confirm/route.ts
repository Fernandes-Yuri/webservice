import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { pool, initDatabase } from '@/lib/db'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { verifyTOTP, generateRecoveryCodes, hashRecoveryCodes } from '@/lib/account-totp'

/**
 * D-WS4 — Confirma o TOTP pendente e ATIVA o 2FA da conta.
 *
 * POST /api/auth/totp/confirm   (requere sessao admin)
 * body: { totpCode }
 *
 * Em caso de sucesso, ativa totp_enabled e gera os codigos de recuperacao
 * de uso unico. Eles voltam AQUI, uma unica vez, em texto puro — o cliente
 * deve exibir e o usuario deve guardar. No DB so ficam os hashes.
 */
export async function POST(request: Request) {
  try {
    const verification = verifyAdminSessionToken(request.headers.get('authorization'))
    if (!verification.valid || !verification.email) {
      return NextResponse.json({ success: false, message: 'Não autorizado.' }, { status: 401 })
    }
    const email = verification.email

    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({ success: false, message: 'Payload inválido.' }, { status: 400 })
    }

    const cleanTotp = typeof body.totpCode === 'string' ? String(body.totpCode).trim().replace(/\D/g, '') : ''
    if (cleanTotp.length !== 6) {
      return NextResponse.json({
        success: false,
        message: 'O código do Google Authenticator deve conter 6 dígitos numéricos.'
      }, { status: 400 })
    }

    await initDatabase()

    const res = await pool.query(
      'SELECT id, totp_secret FROM admin_users WHERE email = $1 LIMIT 1',
      [email]
    )
    if (!res.rowCount || res.rowCount < 1) {
      return NextResponse.json({ success: false, message: 'Conta não encontrada.' }, { status: 404 })
    }
    const user = res.rows[0]

    if (!user.totp_secret) {
      return NextResponse.json({
        success: false,
        message: 'Nenhum segredo pendente. Gere o QR code primeiro (POST /api/auth/totp/enroll).'
      }, { status: 400 })
    }

    if (!verifyTOTP(cleanTotp, user.totp_secret)) {
      return NextResponse.json({
        success: false,
        message: 'Código do autenticador inválido ou expirado. Verifique o horário do celular.'
      }, { status: 401 })
    }

    const codes = generateRecoveryCodes()
    const hashes = await hashRecoveryCodes(codes)

    await pool.query(
      'UPDATE admin_users SET totp_enabled = TRUE, totp_recovery_codes = $2 WHERE id = $1',
      [user.id, hashes]
    )

    return NextResponse.json({ success: true, recoveryCodes: codes })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}
