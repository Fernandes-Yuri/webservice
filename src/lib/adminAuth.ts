import crypto from 'crypto'

/**
 * Retorna o segredo obrigatório das variáveis de ambiente.
 * Sem essa configuração a inicialização falha em hard-fail (fail-closed).
 */
function getAdminSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (!secret) {
    throw new Error('CRITICAL SECURITY ERROR: ADMIN_SESSION_SECRET is not configured on the server.')
  }
  if (secret.length < 32) {
    throw new Error('CRITICAL SECURITY ERROR: ADMIN_SESSION_SECRET must be at least 32 characters (256 bits) of cryptographically strong randomness.')
  }
  return secret
}

export interface AdminTokenPayload {
  email: string
  role: 'superadmin' | 'admin'
  exp: number
}

/**
 * Emite um token de sessão administrativa assinado com HMAC-SHA256.
 * Usa getAdminSecret() para garantir que o segredo está sempre presente.
 */
export function generateAdminSessionToken(email: string, role: 'superadmin' | 'admin' = 'admin'): string {
  const adminSecret = getAdminSecret()
  const payload: AdminTokenPayload = {
    email: email.toLowerCase().trim(),
    role,
    exp: Date.now() + 24 * 60 * 60 * 1000 // 24 horas de validade
  }
  const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signature = crypto
    .createHmac('sha256', adminSecret)
    .update(payloadBase64)
    .digest('base64url')
  return `${payloadBase64}.${signature}`
}

/**
 * AUD-WS08: token de exclusão LGPD em cascata. O endpoint
 * /api/admin/delete-user-data exige um token com userId, mas NENHUMA função
 * no código sabia emiti-lo — a feature documentada como ativa era
 * inalcançável. Formato igual ao de sessão (payloadBase64.signature HMAC).
 * Curta validade (10 min): é uma operação destrutiva.
 */
export function generateDeleteToken(userId: string): string {
  const adminSecret = getAdminSecret()
  const payload: { userId: string; timestamp: number; exp: number } = {
    userId,
    timestamp: Date.now(),
    exp: Date.now() + 10 * 60 * 1000, // 10 minutos
  }
  const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const signature = crypto
    .createHmac('sha256', adminSecret)
    .update(payloadBase64)
    .digest('base64url')
  return `${payloadBase64}.${signature}`
}

/**
 * Valida a integridade e expiração do token de sessão administrativa.
 * Retorna { valid: false } em qualquer cenário inseguro (fail-closed).
 */
export function verifyAdminSessionToken(authHeader: string | null): { valid: boolean; email?: string; role?: string } {
  const adminSecret = getAdminSecret()

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { valid: false }
  }

  const token = authHeader.replace('Bearer ', '').trim()
  const parts = token.split('.')
  if (parts.length !== 2) {
    return { valid: false }
  }

  const [payloadBase64, providedSignature] = parts

  // Recalcula a assinatura esperada com o segredo obrigatório
  let expectedSignature: string
  try {
    expectedSignature = crypto
      .createHmac('sha256', adminSecret)
      .update(payloadBase64)
      .digest('base64url')
  } catch {
    return { valid: false }
  }

  try {
    const bufProvided = Buffer.from(providedSignature)
    const bufExpected = Buffer.from(expectedSignature)

    // Previne exceção de RangeError no timingSafeEqual se os tamanhos divergirem
    if (bufProvided.length !== bufExpected.length) {
      return { valid: false }
    }

    const isSignatureValid = crypto.timingSafeEqual(bufProvided, bufExpected)

    if (!isSignatureValid) {
      return { valid: false }
    }

    const payload: AdminTokenPayload = JSON.parse(
      Buffer.from(payloadBase64, 'base64url').toString('utf-8')
    )

    // Verifica expiração
    if (Date.now() > payload.exp) {
      return { valid: false }
    }

    if (!payload.email || !['admin', 'superadmin'].includes(payload.role)) {
      return { valid: false }
    }

    return { valid: true, email: payload.email, role: payload.role }
  } catch {
    return { valid: false }
  }
}
