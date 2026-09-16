interface RateLimitRecord {
  count: number
  resetTime: number
}

const ipMap = new Map<string, RateLimitRecord>()

// Limpeza peridica de registros expirados
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now()
    for (const [ip, record] of ipMap.entries()) {
      if (now > record.resetTime) {
        ipMap.delete(ip)
      }
    }
  }, 60000).unref?.()
}

// Blocklist manual —IPs com ban permanente.
// ATENÇÃO: 177.104.200.128 é o IP residencial do próprio operador (Graja Fibra).
// NÃO banir: o flood de 13/09/2026 partiu da rede local (aba em loop). Banir = self-lockout.
const BLOCKED_IPS = new Set<string>([
])

export function isBlocked(ip: string): boolean {
  return BLOCKED_IPS.has(ip)
}

export function getClientIp(request: Request): string {
  // Quando atrás da Cloudflare, o IP real vem nestes headers
  const cfIp = request.headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwarded) return forwarded
  const realIp = request.headers.get('x-real-ip')?.trim()
  if (realIp) return realIp
  return '127.0.0.1'
}

export function checkRateLimit(ip: string, limit = 5, windowMs = 60000): { allowed: boolean; remaining: number } {
  const now = Date.now()
  const record = ipMap.get(ip)

  if (!record || now > record.resetTime) {
    ipMap.set(ip, { count: 1, resetTime: now + windowMs })
    return { allowed: true, remaining: limit - 1 }
  }

  if (record.count >= limit) {
    return { allowed: false, remaining: 0 }
  }

  record.count++
  return { allowed: true, remaining: limit - record.count }
}
