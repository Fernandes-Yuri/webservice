/**
 * Cliente HTTP isolado do Portal do Parceiro Web (Modo Sandbox TEST-B2B1).
 *
 * Delimitação de segurança:
 * - Fala EXCLUSIVAMENTE com `/api/internal/partner-sandbox/*` no gateway-api.
 * - Nunca chama endpoints `/api/admin/*`.
 * - A conta e o programa são travados no backend do gateway (`testeb2b@teste.com` / `TEST-B2B1`).
 * - Exige sessão administrativa válida (`admin` / `superadmin`) + `SERVICE_TOKEN`.
 */

import crypto from 'crypto'
import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

const GATEWAY_BASE_URL =
  process.env.GATEWAY_BASE_URL || 'https://api.bragasaude.online'
const INTERNAL_BYPASS_TOKEN = process.env.INTERNAL_BYPASS_TOKEN || ''
const FETCH_TIMEOUT_MS = 10000

const SANDBOX_PREFIX = '/api/internal/partner-sandbox/'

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

function partnerIdentityHeaders(email: string, pathWithoutQuery: string): Record<string, string> {
  const token = getServiceToken()
  if (!token) {
    throw new PartnerGatewayError(503, 'Serviço indisponível.')
  }
  const payload = Buffer.from(
    JSON.stringify({
      email,
      path: pathWithoutQuery,
      exp: Math.floor(Date.now() / 1000) + 45,
    }),
  ).toString('base64url')
  const signature = crypto
    .createHmac('sha256', token)
    .update(payload)
    .digest('hex')
  return { 'X-Admin-Identity': `${payload}.${signature}` }
}

export async function requirePartnerSandboxSession(request: Request): Promise<{ email: string; role: string }> {
  if (!getServiceToken()) {
    throw new PartnerGatewayError(503, 'Portal do Parceiro indisponível.')
  }
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid || !admin.email) {
    throw new PartnerGatewayError(401, 'Acesso não autorizado.')
  }
  if (!['admin', 'superadmin'].includes(admin.role || '')) {
    throw new PartnerGatewayError(403, 'Permissão administrativa necessária.')
  }
  const ip = getClientIp(request)
  if (!checkRateLimit(`partner_sandbox_${admin.email}_${ip}`, 120, 60000).allowed) {
    throw new PartnerGatewayError(429, 'Muitas requisições. Aguarde 1 minuto.')
  }
  return { email: admin.email, role: admin.role || 'admin' }
}

export interface PartnerSandboxRawResponse {
  status: number
  headers: Record<string, string>
  body: Buffer
}

export async function partnerSandboxFetch<T = unknown>(
  adminEmail: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  if (!path.startsWith(SANDBOX_PREFIX)) {
    throw new PartnerGatewayError(403, 'Rota fora do escopo sandbox do parceiro.')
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
        ...partnerIdentityHeaders(adminEmail, pathname),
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

export async function partnerSandboxFetchRaw(
  adminEmail: string,
  path: string,
): Promise<PartnerSandboxRawResponse> {
  if (!path.startsWith(SANDBOX_PREFIX)) {
    throw new PartnerGatewayError(403, 'Rota fora do escopo sandbox do parceiro.')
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
        ...partnerIdentityHeaders(adminEmail, pathname),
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
