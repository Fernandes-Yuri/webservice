import { NextResponse, NextRequest } from 'next/server'
import { CHALLENGE_COOKIE, PARTNER_COOKIE, cookieValue, partnerSlug, readPartnerSession, setPartnerCookie } from './lib/partnerAuth'
import { getClientIp, isBlocked, checkRateLimit } from './lib/rate-limiter'

// AUD-WS(M): antes este arquivo duplicava getIp(), limited(), uma blocklist
// e um Map de hits — tudo paralelo a src/lib/rate-limiter.ts, sem
// sincronização. As duas cópias podiam (e iam) divergir: o IP extraído aqui
// era diferente do extraído nas rotas para a MESMA requisição. Consolidado:
// uma função de IP, uma blocklist, um contador. (Nota: middleware roda em
// Edge Runtime e as rotas em Node, então os Maps continuam separados por
// arquitetura — unificar a LÓGICA é o que esta correção entrega; a fronteira
// Edge/Node é do próprio Next.js.)
//
// AUD-WS(M)/CSP: testei CSP com nonce por request aqui no middleware — o
// Next 16.3 NÃO aplica o nonce aos payloads RSC (self.__next_f.push) que ele
// mesmo injeta como <script> inline (verificado com build + curl na página
// real: os tags continuam sem nonce). A política ficou estática no
// next.config.ts, onde 'unsafe-eval' pôde ser removido com segurança.

export async function middleware(req: NextRequest) {
  const ip = getClientIp(req)
  const path = req.nextUrl.pathname
  const host = (req.headers.get('host') || '').toLowerCase().replace(/:\d+$/, '')
  const slug = partnerSlug(host)
  const isTempReviewTenant = slug === 'horizonte-cuida'

  if (!isTempReviewTenant && isBlocked(ip)) {
    return new NextResponse('Forbidden', { status: 403 })
  }

  // API: 60 req/min por IP (feedback POST já tem limite próprio de 20/min dentro da rota)
  if (!isTempReviewTenant && path.startsWith('/api/')) {
    const r = checkRateLimit(`api:${ip}`, 60, 60000)
    if (!r.allowed) {
      return NextResponse.json(
        { success: false, message: 'Rate limit excedido. Aguarde 1 minuto.' },
        { status: 429, headers: { 'Retry-After': '60' } }
      )
    }
  }

  // Telas de auth: 30 req/min por IP (segura reload-loop tipo o do dia 13/09)
  if (!isTempReviewTenant && (path === '/sign-in' || path === '/recover-password' || path === '/')) {
    const r = checkRateLimit(`auth-page:${ip}`, 30, 60000)
    if (!r.allowed) {
      return new NextResponse('Too Many Requests', {
        status: 429,
        headers: { 'Retry-After': '60' },
      })
    }
  }

  const headers = new Headers(req.headers)
  headers.delete('x-partner-slug')
  const within = (prefix: string) => path === prefix || path.startsWith(prefix + '/')
  const asset = path.startsWith('/_next/') || path === '/favicon.ico'
  if (host === 'admin.bragasaude.online' && !asset && !['/sign-in', '/dashboard', '/admin', '/api/admin', '/api/auth', '/api/feedback'].some(within)) {
    return new NextResponse('Not Found', { status: 404 })
  }
  if (path === '/api/public/parceiro/logo') {
    if (!slug) return new NextResponse('Not Found', { status: 404 })
    headers.set('x-partner-slug', slug)
    return NextResponse.next({ request: { headers } })
  }
  if (slug) {
    headers.set('x-partner-slug', slug)
    if (['/dashboard', '/admin', '/api/admin'].some(within)) return new NextResponse('Not Found', { status: 404 })
    const session = await readPartnerSession(req)
    if (within('/api/parceiro')) {
      const exception = within('/api/parceiro/mfa') || path === '/api/parceiro/logout'
      if (!exception && !session?.mfaVerified) return NextResponse.json({ detail: session ? 'MFA_REQUIRED' : 'UNAUTHORIZED' }, { status: session ? 403 : 401 })
    } else if (!asset) {
      if (session && !session.mfaVerified && !cookieValue(req, CHALLENGE_COOKIE)) {
        const response = NextResponse.redirect(new URL('/entrar', req.url))
        setPartnerCookie(response, PARTNER_COOKIE, '', 0)
        setPartnerCookie(response, CHALLENGE_COOKIE, '', 0)
        return response
      }
      if (session && !session.mfaVerified) {
        const mfaStatus = session.mfaStatus || 'SETUP'
        if (mfaStatus === 'CHALLENGE' && path !== '/entrar') return NextResponse.redirect(new URL('/entrar', req.url))
        if (mfaStatus === 'SETUP' && path !== '/ativar-2fa') return NextResponse.redirect(new URL('/ativar-2fa', req.url))
      }
      if (within('/parceiro') || path === '/' || path === '/ativar-2fa') {
        if (!session) return NextResponse.redirect(new URL('/entrar', req.url))
        if (session.mfaVerified && (path === '/' || path === '/ativar-2fa')) return NextResponse.redirect(new URL('/parceiro', req.url))
      } else if (path !== '/entrar') return new NextResponse('Not Found', { status: 404 })
    }
  } else if (['/parceiro', '/api/parceiro', '/entrar', '/ativar-2fa'].some(within)) {
    return new NextResponse('Not Found', { status: 404 })
  }
  return NextResponse.next({ request: { headers } })
}

export const config = {
  // AUD-WS06 (resíduo): /dashboard ficava de fora — a página só tinha o gate
  // client-side; um IP banido ou em flood de requisições não era barrado nem
  // limitado nas telas do painel. Agora o middleware cobre o painel inteiro.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
