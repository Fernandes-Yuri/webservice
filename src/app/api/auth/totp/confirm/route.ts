import { NextResponse } from 'next/server'
import { totpConfirm } from '@/lib/gateway'
import { verifyAdminSessionToken } from '@/lib/adminAuth'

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

    const result = await totpConfirm(email, cleanTotp)
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ success: false, message: 'Não foi possível confirmar o vínculo. Verifique o código e o horário do celular; aguarde antes de tentar novamente.' }, { status: 400 })
  }
}
