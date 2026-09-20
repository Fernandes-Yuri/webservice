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
// AUD-WS(M): antes existia uma SEGUNDA blocklist idêntica no middleware.ts,
// sem sincronização — podiam (e iam) divergir. Agora só existe esta.
const BLOCKED_IPS = new Set<string>([
])

export function isBlocked(ip: string): boolean {
  return BLOCKED_IPS.has(ip)
}

export function getClientIp(request: Request): string {
  // AUD-WS(M)/AUD-WS05: antes esta cópia aceitava x-forwarded-for SEM alertar
  // que ele é spoofável — divergia da versão (melhor) do middleware. Unificada:
  // cf-connecting-ip é definido PELA Cloudflare no edge, não pode ser forjado
  // pelo cliente e é a fonte correta do IP real. x-forwarded-for só é
  // confiável atrás de um proxy que a gente controle; no tráfego direto é um
  // header qualquer — usamos mesmo assim (é tudo que temos) mas logamos.
  const cfIp = request.headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp

  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (forwarded) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('[rate-limiter] Requisição sem cf-connecting-ip — rate limit por IP pode ser contornado (x-forwarded-for não confiável).')
    }
    return forwarded
  }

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
