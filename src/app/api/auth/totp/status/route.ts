import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { totpStatus } from '@/lib/gateway'

/**
 * D-WS4 — Estado atual do 2FA da conta logada.
 *
 * GET /api/auth/totp/status   (requere sessao admin)
 *
 * Retorna se o 2FA esta ativo e quantos codigos de recuperacao ainda
 * restam. Os codigos em si nunca voltam daqui (so na confirmacao).
 *
 * Migrado para gateway (T-08): o pool.query() foi substituido por chamada
 * ao gateway via gatewayFetch.
 */
export async function GET(request: Request) {
  try {
    const verification = await verifyAdminSessionToken(request.headers.get('authorization'))
    if (!verification.valid || !verification.email) {
      return NextResponse.json({ success: false, message: 'Não autorizado.' }, { status: 401 })
    }

    const result = await totpStatus(verification.email)
    if (!result) {
      return NextResponse.json({ success: false, message: 'Erro ao buscar status.' }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      enabled: result.enabled,
      recoveryLeft: result.recoveryLeft,
    })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}
