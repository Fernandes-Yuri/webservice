import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { totpDisable } from '@/lib/gateway'

/**
 * D-WS4 — Desativa o 2FA da conta.
 *
 * POST /api/auth/totp/disable   (requere sessao admin)
 * body: { totpCode }
 *
 * Exige o codigo atual — desligar 2FA nao pode ser um clique sem provar
 * posse do segundo fator. Limpa segredo e codigos de recuperacao.
 *
 * Migrado para gateway (T-08): o pool.query() foi substituido por chamada
 * ao gateway via gatewayFetch.
 */
export async function POST(request: Request) {
  try {
    const verification = await verifyAdminSessionToken(request.headers.get('authorization'))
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

    // Chama o gateway: verifica TOTP e desabilita
    const result = await totpDisable(email, cleanTotp)
    if (!result) {
      return NextResponse.json({
        success: false,
        message: 'Código do autenticador inválido ou expirado.'
      }, { status: 401 })
    }

    return NextResponse.json({ success: true, message: result.message })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}