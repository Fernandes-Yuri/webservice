import { NextResponse, NextRequest } from 'next/server'

// ATENÇÃO: 177.104.200.128 é o IP residencial do próprio operador (Graja Fibra).
// O flood de 13/09/2026 partiu da rede local (aba em loop). NÃO bloquear aqui = self-lockout.
// Bans permanentes de terceiros vão na Cloudflare (WAF) + tabela blocked_ips via /api/admin/blocked-ips.
const BLOCKED_IPS = new Set<string>([])

const hits = new Map<string, { count: number; reset: number }>()

function getIp(req: NextRequest): string {
  // AUD-WS05: cf-connecting-ip é definido PELA CLOUDFLARE no edge — não pode ser
  // forjado pelo cliente e é a fonte correta do IP real. x-forwarded-for só é
  // confiável atrás de um proxy que a gente controle; no tráfego direto ele é
  // um header qualquer, totalmente spoofável, e era o que alimentava todos os
  // rate limits e bans (ineficazes contra ataques que simplesmente mudavam o
  // header). Prioridade: Cloudflare > fallback.
  const cfIp = req.headers.get('cf-connecting-ip')?.trim()
  if (cfIp) return cfIp

  // Sem Cloudflare na frente: x-forwarded-for NÃO é confiável. Usamos mesmo
  // assim (é tudo que temos num deploy direto), mas logamos para que o time
  // saiba que os limites por IP podem ser contornados nesse cenário.
  const xff = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  if (xff) {
    if (process.env.NODE_ENV === 'production') {
      console.warn('[middleware] Requisição sem cf-connecting-ip — rate limit por IP pode ser contornado (x-forwarded-for não confiável).')
    }
    return xff
  }

  return req.headers.get('x-real-ip')?.trim() || 'unknown'
}

function limited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now()
  const rec = hits.get(key)
  if (!rec || now > rec.reset) {
    hits.set(key, { count: 1, reset: now + windowMs })
    return false
  }
  rec.count++
  return rec.count > limit
}

export function middleware(req: NextRequest) {
  const ip = getIp(req)
  const path = req.nextUrl.pathname

  if (BLOCKED_IPS.has(ip)) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  // API: 60 req/min por IP (feedback POST já tem limite próprio de 20/min dentro da rota)
  if (path.startsWith('/api/')) {
    if (limited(`api:${ip}`, 60, 60000)) {
      return NextResponse.json(
        { success: false, message: 'Rate limit excedido. Aguarde 1 minuto.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      )
    }
  }

  // Telas de auth: 30 req/min por IP (segura reload-loop tipo o do dia 13/09)
  if (path === '/sign-in' || path === '/') {
    if (limited(`auth-page:${ip}`, 30, 60000)) {
      return new NextResponse('Too Many Requests', {
        status: 429,
        headers: { 'Retry-After': '60' },
      })
    }
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/api/:path*', '/sign-in', '/'],
}
