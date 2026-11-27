import { NextResponse } from 'next/server'
import { CHALLENGE_COOKIE, PARTNER_COOKIE, cookieValue, partnerSlug, readPartnerSession, samePartnerOrigin, setPartnerCookie, signPartnerSession, type PartnerSession } from '@/lib/partnerAuth'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

export async function POST(request: Request, context: { params: Promise<{ action: string }> }) {
  const { action } = await context.params
  if (!['login-step1', 'login-step2', 'setup', 'confirm'].includes(action)) return new NextResponse(null, { status: 404 })
  const reply = (detail: string, status: number) => NextResponse.json({ detail }, { status, headers: { 'Cache-Control': 'no-store' } })
  if (!samePartnerOrigin(request)) return reply('Origem inválida.', 403)
  if (!checkRateLimit(`partner-auth:${getClientIp(request)}`, 20, 60000).allowed) return reply('Aguarde 1 minuto.', 429)
  const token = process.env.SERVICE_TOKEN?.trim()
  if (!token) return reply('Portal indisponível.', 503)
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) return reply('Dados inválidos.', 422)
  const session = await readPartnerSession(request)
  const slug = partnerSlug(request.headers.get('host'))!
  if (action !== 'login-step1' && (!session || session.mfaVerified)) return reply('MFA_REQUIRED', 403)
  if (action === 'login-step1' && (typeof body.email !== 'string' || body.email.length > 254 || typeof body.password !== 'string' || !body.password || body.password.length > 128)) return reply('Dados inválidos.', 422)
  if (['confirm', 'login-step2'].includes(action) && (typeof body.code !== 'string' || !(action === 'confirm' ? /^\d{6}$/ : /^(?:\d{6}|[a-f0-9]{32})$/).test(body.code))) return reply('Código inválido.', 422)
  if (action === 'confirm' && body.saved !== true) return reply('Confirme que salvou os códigos.', 422)
  const payload = action === 'login-step1' ? { email: body.email, password: body.password, portalSlug: slug } : { challengeToken: cookieValue(request, CHALLENGE_COOKIE), ...(action !== 'setup' ? { code: body.code } : {}) }
  try {
    const upstream = await fetch(`${process.env.GATEWAY_BASE_URL || 'https://api.bragasaude.online'}/api/internal/partner-web/${action === 'setup' || action === 'confirm' ? 'mfa/' : ''}${action}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Internal-Bypass': process.env.INTERNAL_BYPASS_TOKEN || '' },
      body: JSON.stringify(payload), cache: 'no-store', signal: AbortSignal.timeout(10000),
    })
    if (!upstream.ok) return reply('Não foi possível autenticar. Verifique os dados ou entre novamente.', upstream.status)
    const data = await upstream.json()
    if (action === 'setup') return NextResponse.json({ secret: data.secret, otpauthUri: data.otpauthUri, recoveryCodes: data.recoveryCodes }, { headers: { 'Cache-Control': 'no-store' } })
    const first = action === 'login-step1'
    if (data.portalSlug !== slug || !data.userId || !data.programId || !Number.isInteger(data.sessionVersion) || (first ? !['MFA_SETUP_REQUIRED', 'MFA_CHALLENGE_REQUIRED'].includes(data.status) || typeof data.challengeToken !== 'string' : data.mfaVerified !== true || data.userId !== session!.userId || data.programId !== session!.programId)) return reply('Resposta de autenticação inválida.', 502)
    const next: PartnerSession = { userId: data.userId, email: first ? body.email.trim().toLowerCase() : session!.email, programId: data.programId, portalSlug: slug, sessionVersion: data.sessionVersion, mfaVerified: !first, exp: first ? Math.floor(Date.now()/1000) + 300 : data.exp }
    const response = NextResponse.json({ status: first ? data.status : 'AUTHENTICATED' }, { headers: { 'Cache-Control': 'no-store' } })
    setPartnerCookie(response, PARTNER_COOKIE, await signPartnerSession(next), first ? 300 : 3600)
    setPartnerCookie(response, CHALLENGE_COOKIE, first ? data.challengeToken : '', first ? 300 : 0)
    return response
  } catch { return reply('Portal temporariamente indisponível.', 502) }
}
