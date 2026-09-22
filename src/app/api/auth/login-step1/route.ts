import { NextResponse } from 'next/server'
import { getErrorMessage } from '@/lib/api-utils'
import { generateAdminSessionToken } from '@/lib/adminAuth'
import crypto from 'crypto'
import bcrypt from 'bcryptjs'

import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'
import { verifyTurnstile, turnstileFail } from '@/lib/turnstile'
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

    const { email, password, turnstileToken } = body

    if (!email || !password) {
      return NextResponse.json({
        success: false,
        message: 'E-mail e senha são obrigatórios.'
      }, { status: 400 })
    }

    if (!await verifyTurnstile(turnstileToken, ip)) {
      return NextResponse.json(turnstileFail(), { status: 403 })
    }

    const inputEmail = String(email).toLowerCase().trim()
    const inputPassword = String(password).trim()

    // O portal roda no Render, fora da VPC — nao chega no RDS privado.
    // As credenciais sao verificadas pelo gateway (EC2) e o veredito
    // volta aqui. O token de sessao (HMAC/ADMIN_SESSION_SECRET) e cunhado
    // so neste servidor (doc 12). Fallback do .env mantido para o
    // superadmin de emergencia.
    const adminUser = await adminLogin(inputEmail, inputPassword)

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
      const token = generateAdminSessionToken(adminUser.email, adminUser.role as 'superadmin' | 'admin')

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

    // 2. Fallback de retrocompatibilidade para superadmin configurado no .env
    const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase().trim()
    const adminPasswordHash = process.env.ADMIN_PASSWORD_HASH?.trim().replace(/^["']|["']$/g, '') || null
    const rawAdminPassword = process.env.ADMIN_PASSWORD
    const adminPassword = rawAdminPassword ? String(rawAdminPassword).trim().replace(/^["']|["']$/g, '') : null

    if (adminEmail && inputEmail === adminEmail) {
      let isPasswordValid = false

      if (adminPasswordHash) {
        if (adminPasswordHash.startsWith('$2a$') || adminPasswordHash.startsWith('$2b$') || adminPasswordHash.startsWith('$2y$')) {
          isPasswordValid = await bcrypt.compare(inputPassword, adminPasswordHash)
        } else {
          const hashInput = crypto.createHash('sha256').update(inputPassword).digest('hex')
          const bufInput = Buffer.from(hashInput)
          const bufAdmin = Buffer.from(adminPasswordHash)
          if (bufInput.length === bufAdmin.length) {
            isPasswordValid = crypto.timingSafeEqual(bufInput, bufAdmin)
          }
        }
      } else if (adminPassword) {
        const hashInput = crypto.createHash('sha256').update(inputPassword).digest()
        const hashAdmin = crypto.createHash('sha256').update(adminPassword).digest()
        isPasswordValid = crypto.timingSafeEqual(hashInput, hashAdmin)
      }

      if (isPasswordValid) {
        // Se configurado com TOTP obrigatório, pode requerer o 2FA
        const token = generateAdminSessionToken(adminEmail, 'superadmin')
        return NextResponse.json({
          success: true,
          message: 'Login master realizado com sucesso!',
          token,
          user: {
            email: adminEmail,
            role: 'superadmin'
          }
        })
      }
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
