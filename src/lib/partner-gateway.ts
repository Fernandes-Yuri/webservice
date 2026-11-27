import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { readPartnerSession, samePartnerOrigin, type PartnerSession } from '@/lib/partnerAuth'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

const GATEWAY_BASE_URL =
  process.env.GATEWAY_BASE_URL || 'https://api.bragasaude.online'
const INTERNAL_BYPASS_TOKEN = process.env.INTERNAL_BYPASS_TOKEN || ''
const FETCH_TIMEOUT_MS = 10000

const PARTNER_PREFIX = '/api/internal/partner-web/'

export class PartnerGatewayError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

function getServiceToken(): string {
  return (process.env.SERVICE_TOKEN || '').trim()
}

function partnerIdentityHeaders(session: PartnerSession, path: string): Record<string, string> {
  const payload = Buffer.from(JSON.stringify({ ...session, path, exp: Math.floor(Date.now()/1000) + 45 })).toString('base64url')
  return { 'X-Partner-Identity': `${payload}.${crypto.createHmac('sha256', getServiceToken()).update(payload).digest('hex')}` }
}

export async function requirePartnerSession(request: Request): Promise<PartnerSession> {
  if (!getServiceToken()) throw new PartnerGatewayError(503, 'Portal indisponível.')
  const session = await readPartnerSession(request)
  if (!session) throw new PartnerGatewayError(401, 'UNAUTHORIZED')
  if (!session.mfaVerified) throw new PartnerGatewayError(403, 'MFA_REQUIRED')
  if (!['GET', 'HEAD'].includes(request.method) && !samePartnerOrigin(request)) throw new PartnerGatewayError(403, 'Origem inválida.')
  if (!checkRateLimit(`partner:${session.userId}:${getClientIp(request)}`, 120, 60000).allowed) throw new PartnerGatewayError(429, 'Aguarde 1 minuto.')
  return session
}

export interface PartnerRawResponse {
  status: number
  headers: Record<string, string>
  body: Buffer
}

export async function partnerFetch<T = unknown>(
  session: PartnerSession,
  path: string,
  init?: RequestInit,
): Promise<T> {
  if (!path.startsWith(PARTNER_PREFIX)) {
    throw new PartnerGatewayError(403, 'Rota fora do escopo do parceiro.')
  }
  const token = getServiceToken()
  if (!token) {
    throw new PartnerGatewayError(503, 'Portal do Parceiro indisponível.')
  }

  const [pathname] = path.split('?')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const res = await fetch(`${GATEWAY_BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'X-Internal-Bypass': INTERNAL_BYPASS_TOKEN,
        ...partnerIdentityHeaders(session, pathname),
        ...(init?.headers || {}),
      },
      signal: controller.signal,
    })

    const data = await res.json().catch(() => null)
    if (!res.ok) {
      const detail =
        data && typeof data === 'object' && 'detail' in data && typeof data.detail === 'string'
          ? data.detail
          : `Falha no gateway (${res.status}).`
      throw new PartnerGatewayError(res.status, detail)
    }
    return data as T
  } catch (err) {
    if (err instanceof PartnerGatewayError) {
      throw err
    }
    throw new PartnerGatewayError(502, 'Falha de comunicação com o gateway.')
  } finally {
    clearTimeout(timeout)
  }
}

export async function partnerFetchRaw(
  session: PartnerSession,
  path: string,
): Promise<PartnerRawResponse> {
  if (!path.startsWith(PARTNER_PREFIX)) {
    throw new PartnerGatewayError(403, 'Rota fora do escopo do parceiro.')
  }
  const token = getServiceToken()
  if (!token) {
    throw new PartnerGatewayError(503, 'Portal do Parceiro indisponível.')
  }

  const [pathname] = path.split('?')
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)

  try {
    const res = await fetch(`${GATEWAY_BASE_URL}${path}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        'X-Internal-Bypass': INTERNAL_BYPASS_TOKEN,
        ...partnerIdentityHeaders(session, pathname),
      },
      signal: controller.signal,
    })

    if (!res.ok) {
      let detail = `Falha no gateway (${res.status}).`
      try {
        const data = await res.json().catch(() => null)
        if (data && typeof data === 'object' && 'detail' in data && typeof data.detail === 'string') {
          detail = data.detail
        }
      } catch {
        // ignora corpo não-JSON em erros
      }
      throw new PartnerGatewayError(res.status, detail)
    }

    const arrayBuffer = await res.arrayBuffer()
    const headers: Record<string, string> = {}
    res.headers.forEach((value, key) => {
      headers[key] = value
    })
    return {
      status: res.status,
      headers,
      body: Buffer.from(arrayBuffer),
    }
  } catch (err) {
    if (err instanceof PartnerGatewayError) {
      throw err
    }
    throw new PartnerGatewayError(502, 'Falha de comunicação com o gateway.')
  } finally {
    clearTimeout(timeout)
  }
}

export function partnerErrorResponse(err: unknown): NextResponse {
  if (err instanceof PartnerGatewayError) {
    return NextResponse.json(
      { detail: err.message },
      { status: err.status, headers: { 'Cache-Control': 'no-store' } },
    )
  }
  return NextResponse.json(
    { detail: 'Erro interno ao processar requisição do parceiro.' },
    { status: 500, headers: { 'Cache-Control': 'no-store' } },
  )
}

export function isValidResourceId(value: string): boolean {
  return /^[A-Za-z0-9_-]{1,128}$/.test(value)
}
