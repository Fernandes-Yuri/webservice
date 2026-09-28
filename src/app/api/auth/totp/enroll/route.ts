import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { totpEnroll } from '@/lib/gateway'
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
 *
 * Migrado para gateway (T-08): o pool.query() foi substituido por chamada
 * ao gateway via gatewayFetch. O QR code continua sendo gerado localmente.
 */
export async function POST(request: Request) {
  try {
    const verification = verifyAdminSessionToken(request.headers.get('authorization'))
    if (!verification.valid || !verification.email) {
      return NextResponse.json({ success: false, message: 'Não autorizado.' }, { status: 401 })
    }
    const email = verification.email

    // Chama o gateway: gera e armazena o segredo pendente
    const result = await totpEnroll(email)
    if (!result) {
      return NextResponse.json({ success: false, message: 'Erro ao gerar TOTP.' }, { status: 500 })
    }

    // QR code gerado localmente (mesmo comportamento do original)
    const qrDataUrl = await QRCode.toDataURL(result.otpauthUri)

    return NextResponse.json({
      success: true,
      otpauthUri: result.otpauthUri,
      secret: result.secret,
      qrDataUrl,
    })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}
