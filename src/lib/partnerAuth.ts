import { NextResponse } from 'next/server'

export const PARTNER_COOKIE = '__Host-braga_partner_session'
export const CHALLENGE_COOKIE = '__Host-braga_partner_challenge'
export interface PartnerSession {
  userId: string; email: string; programId: string; portalSlug: string
  sessionVersion: number; mfaVerified: boolean; mfaStatus?: 'SETUP' | 'CHALLENGE'; exp: number
}
export function partnerSlug(host: string | null): string | null {
  const match = (host || '').toLowerCase().replace(/:\d+$/, '').match(/^([a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?)\.bragasaude\.online$/)
  return match && !['admin', 'api', 'www'].includes(match[1]) ? match[1] : null
}
async function key() {
  const secret = process.env.SERVICE_TOKEN?.trim()
  if (!secret) throw new Error('Portal indisponível')
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}
export async function signPartnerSession(session: PartnerSession): Promise<string> {
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify(session)))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')
  const bytes = await crypto.subtle.sign('HMAC', await key(), new TextEncoder().encode('partner-session:' + payload))
  return payload + '.' + Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('')
}
export function cookieValue(request: Request, name: string) {
  return request.headers.get('cookie')?.split(';').map(v => v.trim()).find(v => v.startsWith(name + '='))?.slice(name.length + 1)
}
export async function readPartnerSession(request: Request): Promise<PartnerSession | null> {
  try {
    const [payload, signature] = (cookieValue(request, PARTNER_COOKIE) || '').split('.')
    if (!payload || !/^[a-f0-9]{64}$/.test(signature)) return null
    const bytes = Uint8Array.from(signature.match(/../g)!, v => parseInt(v, 16))
    if (!await crypto.subtle.verify('HMAC', await key(), bytes, new TextEncoder().encode('partner-session:' + payload))) return null
    const s = JSON.parse(decodeURIComponent(escape(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))))
    if (!['userId', 'email', 'programId', 'portalSlug'].every(k => typeof s[k] === 'string' && s[k]) || !Number.isInteger(s.sessionVersion) || typeof s.mfaVerified !== 'boolean' || (s.mfaStatus !== undefined && !['SETUP', 'CHALLENGE'].includes(s.mfaStatus)) || !Number.isFinite(s.exp) || s.exp <= Date.now()/1000 || s.exp > Date.now()/1000 + 3600 || s.portalSlug !== partnerSlug(request.headers.get('host'))) return null
    return s
  } catch { return null }
}
export function setPartnerCookie(response: NextResponse, name: string, value: string, maxAge: number) {
  response.cookies.set(name, value, { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge })
}
export function samePartnerOrigin(request: Request) {
  return !!partnerSlug(request.headers.get('host')) && request.headers.get('origin') === `https://${request.headers.get('host')}`
}
