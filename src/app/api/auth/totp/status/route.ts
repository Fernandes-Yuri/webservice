import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { pool, initDatabase } from '@/lib/db'
import { verifyAdminSessionToken } from '@/lib/adminAuth'

/**
 * D-WS4 — Estado atual do 2FA da conta logada.
 *
 * GET /api/auth/totp/status   (requere sessao admin)
 *
 * Retorna se o 2FA esta ativo e quantos codigos de recuperacao ainda
 * restam. Os codigos em si nunca voltam daqui (so na confirmacao).
 */
export async function GET(request: Request) {
  try {
    const verification = verifyAdminSessionToken(request.headers.get('authorization'))
    if (!verification.valid || !verification.email) {
      return NextResponse.json({ success: false, message: 'Não autorizado.' }, { status: 401 })
    }
    const email = verification.email

    await initDatabase()

    const res = await pool.query(
      `SELECT totp_enabled,
              (SELECT count(*) FROM unnest(totp_recovery_codes) AS c) AS recovery_left
       FROM admin_users WHERE email = $1 LIMIT 1`,
      [email]
    )
    if (!res.rowCount || res.rowCount < 1) {
      return NextResponse.json({ success: false, message: 'Conta não encontrada.' }, { status: 404 })
    }
    const row = res.rows[0]

    return NextResponse.json({
      success: true,
      enabled: Boolean(row.totp_enabled),
      recoveryLeft: Number(row.recovery_left ?? 0)
    })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}
