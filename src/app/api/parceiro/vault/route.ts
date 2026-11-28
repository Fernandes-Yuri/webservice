/**
 * GET/PUT/DELETE /api/parceiro/vault
 *
 * Proxy do cofre Zero-Knowledge para o gateway. O corpo é SOMENTE a
 * configuração pública do cofre (`VaultConfig`): algoritmo KDF, salts e
 * material já cifrado. NUNCA aceita passphrase, KEK, código de recuperação,
 * DEK ou plaintext — esses nunca saem do navegador.
 *
 * `PUT` reescreve o corpo com uma allowlist estrita de campos e valida
 * limites de KDF/schema; qualquer campo extra é recusado com 422.
 */

import { NextResponse } from 'next/server'
import {
  PartnerGatewayError,
  partnerErrorResponse,
  partnerFetch,
  requirePartnerSession,
} from '@/lib/partner-gateway'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const VAULT_PATH = '/api/internal/partner-web/vault'

const KDF_ALGORITHM_PATTERN = /^[A-Za-z0-9-]{1,40}$/
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/

const MIN_KDF_ITERATIONS = 100_000
const MAX_KDF_ITERATIONS = 2_000_000

interface FieldRule {
  maxLength: number
  kind: 'text' | 'base64'
}

const VAULT_FIELD_RULES: Record<string, FieldRule> = {
  kdfAlgorithm: { maxLength: 40, kind: 'text' },
  kdfSaltB64: { maxLength: 256, kind: 'base64' },
  recoverySaltB64: { maxLength: 256, kind: 'base64' },
  wrappedKekRecoveryB64: { maxLength: 4096, kind: 'base64' },
  kekCheckB64: { maxLength: 2048, kind: 'base64' },
}

const VAULT_FIELDS = [
  'kdfAlgorithm',
  'kdfSaltB64',
  'kdfIterations',
  'recoverySaltB64',
  'wrappedKekRecoveryB64',
  'kekCheckB64',
  'schemaVersion',
] as const

class InvalidVaultConfigError extends Error {}

function invalidResponse(detail: string): NextResponse {
  return NextResponse.json(
    { detail },
    { status: 422, headers: { 'Cache-Control': 'no-store' } },
  )
}

function isValidBase64(value: string, maxLength: number): boolean {
  return (
    value.length > 0 &&
    value.length <= maxLength &&
    value.length % 4 === 0 &&
    BASE64_PATTERN.test(value)
  )
}

/** Valida e devolve APENAS os campos permitidos do VaultConfig. */
function sanitizeVaultConfig(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new InvalidVaultConfigError('Corpo JSON inválido.')
  }
  const record = input as Record<string, unknown>

  for (const key of Object.keys(record)) {
    if (!(VAULT_FIELDS as readonly string[]).includes(key)) {
      throw new InvalidVaultConfigError(`Campo não permitido na configuração do cofre: ${key}`)
    }
  }

  for (const [field, rule] of Object.entries(VAULT_FIELD_RULES)) {
    const value = record[field]
    if (typeof value !== 'string') {
      throw new InvalidVaultConfigError(`Campo ${field} ausente ou inválido.`)
    }
    if (rule.kind === 'base64') {
      if (!isValidBase64(value, rule.maxLength)) {
        throw new InvalidVaultConfigError(`Campo ${field} não está em base64 válido.`)
      }
    } else if (
      value.length > rule.maxLength ||
      !KDF_ALGORITHM_PATTERN.test(value)
    ) {
      throw new InvalidVaultConfigError(`Campo ${field} inválido.`)
    }
  }

  const iterations = record.kdfIterations
  if (
    typeof iterations !== 'number' ||
    !Number.isInteger(iterations) ||
    iterations < MIN_KDF_ITERATIONS ||
    iterations > MAX_KDF_ITERATIONS
  ) {
    throw new InvalidVaultConfigError(
      `kdfIterations deve ser inteiro entre ${MIN_KDF_ITERATIONS} e ${MAX_KDF_ITERATIONS}.`,
    )
  }

  if (record.schemaVersion !== 1) {
    throw new InvalidVaultConfigError('schemaVersion do cofre deve ser 1.')
  }

  // Ordem explícita: nada do corpo original vaza para o gateway.
  return {
    kdfAlgorithm: record.kdfAlgorithm,
    kdfSaltB64: record.kdfSaltB64,
    kdfIterations: record.kdfIterations,
    recoverySaltB64: record.recoverySaltB64,
    wrappedKekRecoveryB64: record.wrappedKekRecoveryB64,
    kekCheckB64: record.kekCheckB64,
    schemaVersion: 1,
  }
}

export async function GET(request: Request) {
  try {
    const session = await requirePartnerSession(request)
    let data: { vault?: unknown }
    try {
      data = await partnerFetch(session, VAULT_PATH, { method: 'GET' })
    } catch (err) {
      // Gateway sem a feature → cofre ainda não configurado.
      if (err instanceof PartnerGatewayError && err.status === 404) {
        data = { vault: null }
      } else {
        throw err
      }
    }
    return NextResponse.json(
      { vault: data?.vault ?? null },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    return partnerErrorResponse(err)
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requirePartnerSession(request)
    const body = await request.json().catch(() => null)

    let config: Record<string, unknown>
    try {
      config = sanitizeVaultConfig(body)
    } catch (err) {
      if (err instanceof InvalidVaultConfigError) {
        return invalidResponse(err.message)
      }
      throw err
    }

    const data = await partnerFetch<{ vault?: unknown }>(session, VAULT_PATH, {
      method: 'PUT',
      body: JSON.stringify(config),
    })

    return NextResponse.json(
      { vault: data?.vault ?? config },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    return partnerErrorResponse(err)
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requirePartnerSession(request)
    const data = await partnerFetch<{ vault?: unknown }>(session, VAULT_PATH, {
      method: 'DELETE',
    })
    return NextResponse.json(
      { vault: data?.vault ?? null },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
