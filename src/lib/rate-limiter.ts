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
  const header = process.env.PORTAL_TRUSTED_IP_HEADER?.toLowerCase()
  const proof = process.env.PORTAL_PROXY_PROOF
  if (!header || !proof || proof.length < 32 || request.headers.get('x-portal-proxy-proof') !== proof) return 'unknown'
  if (!['cf-connecting-ip', 'x-forwarded-for', 'x-real-ip'].includes(header)) return 'unknown'
  // O proxy deve sobrescrever estes headers e bloquear o acesso direto à origem.
  const value = request.headers.get(header)?.split(',')[0]?.trim() || ''
  const ipv4 = value.split('.')
  if (ipv4.length === 4 && ipv4.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255)) return value
  if (value.length <= 45 && /^[0-9a-f:]+$/i.test(value) && value.includes(':')) return value.toLowerCase()
  return 'unknown'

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
