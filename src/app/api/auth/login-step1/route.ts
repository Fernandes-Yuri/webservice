import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { generateAdminSessionToken } from '@/lib/adminAuth'

import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'
import { verifyNativeChallenge, challengeFailure } from '@/lib/native-antibot'
import { adminLogin } from '@/lib/gateway'

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request)
    if (await isIpBlocked(ip)) {
      return NextResponse.json({ success: false, message: 'Acesso bloqueado.' }, { status: 403 })
    }
    await recordHit(ip, '/api/auth/login-step1').catch(() => {})
    const rateCheck = checkRateLimit(`login_${ip}`, 5, 60000)
    if (!rateCheck.allowed) {
      return NextResponse.json({
        success: false,
        message: 'Muitas tentativas consecutivas. Aguarde 1 minuto antes de tentar novamente.'
      }, { status: 429 })
    }

    const body = await request.json().catch(() => null)
    if (!body) {
      return NextResponse.json({
        success: false,
        message: 'Payload inválido.'
      }, { status: 400 })
    }

    const { email, password, antiBot } = body

    if (!email || !password) {
      return NextResponse.json({
        success: false,
        message: 'E-mail e senha são obrigatórios.'
      }, { status: 400 })
    }

    if (!await verifyNativeChallenge(antiBot, 'login')) {
      return NextResponse.json(challengeFailure, { status: 403 })
    }

    const inputEmail = String(email).toLowerCase().trim()
    const inputPassword = String(password)

    // O portal roda no Render, fora da VPC — nao chega no RDS privado.
    // As credenciais sao verificadas pelo gateway (EC2) e o veredito
    // volta aqui. O token de sessao (HMAC/ADMIN_SESSION_SECRET) e cunhado
    // somente neste servidor. Credenciais antigas de ambiente não substituem o banco.
    const adminUser = await adminLogin(inputEmail, inputPassword, ip)

    if (adminUser) {
      // D-WS4: se a conta tem 2FA ativo, a senha so nao basta. O segundo
      // passo (TOTP da conta ou codigo de recuperacao de uso unico) e
      // validado em /api/auth/login-step2. Aqui nao emitimos token de
      // sessao — nenhum acesso e concedido so com a senha.
      if (adminUser.totp_enabled) {
        return NextResponse.json({
          success: true,
          requiresTotp: true,
          message: 'Autenticação em dois fatores necessária.'
        })
      }

      // Emite o token de sessão autenticado
      const token = generateAdminSessionToken(adminUser.email, adminUser.role as 'superadmin' | 'admin', adminUser.session_version)

      return NextResponse.json({
        success: true,
        message: 'Login realizado com sucesso!',
        token,
        user: {
          id: adminUser.id,
          email: adminUser.email,
          role: adminUser.role
        }
      })
    }

    // 3. Resposta fail-closed para qualquer credencial inválida (sem vazamento de existência)
    return NextResponse.json({
      success: false,
      message: 'Credenciais inválidas. Verifique seu e-mail e sua senha.'
    }, { status: 401 })

  } catch (error: unknown) {
    return NextResponse.json({
      success: false,
      message: getErrorMessage(error)
    }, { status: 500 })
  }
}
