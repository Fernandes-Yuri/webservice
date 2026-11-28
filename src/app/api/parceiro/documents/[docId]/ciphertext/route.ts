import { NextResponse } from 'next/server'
import {
  isValidResourceId,
  partnerErrorResponse,
  partnerFetch,
  PartnerGatewayError,
  requirePartnerSession,
} from '@/lib/partner-gateway'

/**
 * Proxy same-origin do ciphertext do Blind Relay.
 *
 * O navegador nunca fala com a URL pré-assinada do R2 (bloqueada por CORS e
 * desnecessária): o servidor resolve a URL pré-assinada via gateway, busca
 * os bytes e devolve apenas o ciphertext. A URL pré-assinada nunca aparece em
 * headers nem no corpo da resposta — Zero-Knowledge preservado: o servidor
 * segue sem ver chave privada nem texto claro.
 */

/**
 * Limite de segurança para o ciphertext. O gateway aceita até 21 MiB
 * (`MAX_RELAY_CIPHERTEXT_BYTES`); 24 MiB dá folga para o envelope.
 */
const MAX_CIPHERTEXT_BYTES = 24 * 1024 * 1024

/** Timeout da busca dos bytes no storage (21 MiB em rede lenta). */
const STORAGE_FETCH_TIMEOUT_MS = 30000

/** Sufixos de host aceitos para o storage (R2/S3 clássico). */
const STORAGE_HOST_SUFFIXES = ['.r2.cloudflarestorage.com', '.amazonaws.com', '.r2.dev'] as const

const CIPHERTEXT_ERROR = 'Falha ao obter ciphertext do Blind Relay.'

/**
 * Escape hatch operacional para endpoints S3/R2 customizados (`R2_ENDPOINT`/
 * `S3_ENDPOINT`) e domínios próprios: CSV de hosts em
 * `PARTNER_CIPHERTEXT_ALLOWED_HOSTS` (trim/lowercase, sem scheme nem porta).
 * Host público fora da lista continua recusado com 502.
 */
function envAllowedStorageHosts(): string[] {
  return (process.env.PARTNER_CIPHERTEXT_ALLOWED_HOSTS || '')
    .split(',')
    .map((host) => host.trim().toLowerCase().replace(/\.$/, ''))
    .filter(Boolean)
}

/** Hosts explicitamente configurados (gateway) também são aceitos. */
function configuredStorageHosts(): string[] {
  const hosts: string[] = []
  for (const value of [process.env.GATEWAY_BASE_URL, process.env.NEXT_PUBLIC_GATEWAY_BASE_URL]) {
    if (!value) continue
    try {
      hosts.push(new URL(value).hostname.toLowerCase().replace(/\.$/, ''))
    } catch {
      // configuração inválida é ignorada; o allowlist de sufixos segue valendo
    }
  }
  return hosts
}

/** IPv4 literal (retorna null quando o host não é IPv4). */
function parseIpv4(host: string): number[] | null {
  const match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
  if (!match) return null
  const octets = match.slice(1).map((part) => Number(part))
  if (octets.some((octet) => octet > 255)) return null
  return octets
}

/** Rejeita faixas privadas, loopback, link-local, CGNAT e multicast. */
function isPrivateIpv4(octets: number[]): boolean {
  const [a, b] = octets
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    a >= 224
  )
}

/** Rejeita IPv6 loopback/link-local/ULA e IPv4 mapeado. */
function isPrivateIpv6(host: string): boolean {
  const normalized = host.replace(/%.+$/, '')
  if (normalized === '::' || normalized === '::1') return true
  if (/^f[cd][0-9a-f]{0,2}:/.test(normalized)) return true
  if (/^fe[89ab][0-9a-f]?:/.test(normalized)) return true
  if (normalized.startsWith('::ffff:')) {
    const mapped = parseIpv4(normalized.slice('::ffff:'.length))
    return mapped ? isPrivateIpv4(mapped) : true
  }
  return false
}

/**
 * Guarda SSRF: a URL pré-assinada só pode apontar para o storage configurado,
 * por HTTPS, sem credenciais embutidas e sem destinos internos.
 */
function assertAllowedStorageUrl(rawUrl: string): URL {
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)
  }

  if (parsed.protocol !== 'https:') throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)
  if (parsed.username || parsed.password) throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)
  if (parsed.port && parsed.port !== '443') throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)

  // `URL.hostname` mantém os colchetes de IPv6; removemos para as checagens.
  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '')
  if (!hostname) throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) {
    throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)
  }

  const ipv4 = parseIpv4(hostname)
  if (ipv4 && isPrivateIpv4(ipv4)) throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)
  if (!ipv4 && hostname.includes(':') && isPrivateIpv6(hostname)) {
    throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)
  }

  const allowed =
    STORAGE_HOST_SUFFIXES.some((suffix) => hostname.endsWith(suffix)) ||
    envAllowedStorageHosts().includes(hostname) ||
    configuredStorageHosts().includes(hostname)
  if (!allowed) throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)

  return parsed
}

function readDeclaredLength(upstream: Response): number | null {
  const raw = upstream.headers.get('content-length')
  if (!raw) return null
  const value = Number(raw)
  return Number.isFinite(value) && value >= 0 ? value : null
}

export async function GET(
  request: Request,
  context: { params: Promise<{ docId: string }> },
) {
  try {
    const session = await requirePartnerSession(request)
    const { docId } = await context.params
    if (!isValidResourceId(docId)) {
      return NextResponse.json(
        { detail: 'Identificador de documento inválido.' },
        { status: 422, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    // A URL pré-assinada existe apenas no servidor; jamais volta ao navegador.
    const bundle = await partnerFetch<{ downloadUrl?: unknown }>(
      session,
      `/api/internal/partner-web/documents/${docId}/download-url`,
      { method: 'GET' },
    )
    if (typeof bundle?.downloadUrl !== 'string' || !bundle.downloadUrl) {
      throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)
    }

    const target = assertAllowedStorageUrl(bundle.downloadUrl)

    let upstream: Response
    try {
      upstream = await fetch(target.toString(), {
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.timeout(STORAGE_FETCH_TIMEOUT_MS),
      })
    } catch {
      throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)
    }

    if (!upstream.ok) throw new PartnerGatewayError(502, CIPHERTEXT_ERROR)

    const declaredLength = readDeclaredLength(upstream)
    if (declaredLength !== null && declaredLength > MAX_CIPHERTEXT_BYTES) {
      throw new PartnerGatewayError(413, 'Documento excede o limite de 24 MiB.')
    }

    const bytes = Buffer.from(await upstream.arrayBuffer())
    if (bytes.byteLength > MAX_CIPHERTEXT_BYTES) {
      throw new PartnerGatewayError(413, 'Documento excede o limite de 24 MiB.')
    }

    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Length': String(bytes.byteLength),
        'Content-Disposition': `attachment; filename="${docId}.enc"`,
      },
    })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
