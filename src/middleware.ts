import { NextResponse, NextRequest } from 'next/server'
import { getClientIp, isBlocked, checkRateLimit } from './lib/rate-limiter'

// AUD-WS(M): antes este arquivo duplicava getIp(), limited(), uma blocklist
// e um Map de hits — tudo paralelo a src/lib/rate-limiter.ts, sem
// sincronização. As duas cópias podiam (e iam) divergir: o IP extraído aqui
// era diferente do extraído nas rotas para a MESMA requisição. Consolidado:
// uma função de IP, uma blocklist, um contador. (Nota: middleware roda em
// Edge Runtime e as rotas em Node, então os Maps continuam separados por
// arquitetura — unificar a LÓGICA é o que esta correção entrega; a fronteira
// Edge/Node é do próprio Next.js.)

export function middleware(req: NextRequest) {
  const ip = getClientIp(req)
  const path = req.nextUrl.pathname

  if (isBlocked(ip)) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  // API: 60 req/min por IP (feedback POST já tem limite próprio de 20/min dentro da rota)
  if (path.startsWith('/api/')) {
    const r = checkRateLimit(`api:${ip}`, 60, 60000)
    if (!r.allowed) {
      return NextResponse.json(
        { success: false, message: 'Rate limit excedido. Aguarde 1 minuto.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      )
    }
  }

  // Telas de auth: 30 req/min por IP (segura reload-loop tipo o do dia 13/09)
  if (path === '/sign-in' || path === '/') {
    const r = checkRateLimit(`auth-page:${ip}`, 30, 60000)
    if (!r.allowed) {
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
