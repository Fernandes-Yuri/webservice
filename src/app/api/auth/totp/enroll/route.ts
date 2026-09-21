import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { pool, initDatabase } from '@/lib/db'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { getTOTPUri } from '@/lib/totp'
import { generateAccountSecret } from '@/lib/account-totp'
import QRCode from 'qrcode'

/**
 * D-WS4 — Gera (ou regera) o TOTP da propria conta.
 *
 * POST /api/auth/totp/enroll   (requere sessao admin)
 *
 * Guarda o segredo como PENDENTE: o 2FA so ativa depois de confirmar um
 * codigo em /confirm. Re-emitir o QR substitui o segredo anterior — por
 * isso zera totp_enabled e obriga a re-confirmar (nao da pra ficar com
 * dois segredos validos ao mesmo tempo).
 */
export async function POST(request: Request) {
  try {
    const verification = verifyAdminSessionToken(request.headers.get('authorization'))
    if (!verification.valid || !verification.email) {
      return NextResponse.json({ success: false, message: 'Não autorizado.' }, { status: 401 })
    }
    const email = verification.email

    await initDatabase()

    const secret = generateAccountSecret()
    const otpauthUri = getTOTPUri(email, secret)
    const qrDataUrl = await QRCode.toDataURL(otpauthUri)

    await pool.query(
      'UPDATE admin_users SET totp_secret = $1, totp_enabled = FALSE WHERE email = $2',
      [secret, email]
    )

    return NextResponse.json({ success: true, otpauthUri, secret, qrDataUrl })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}
