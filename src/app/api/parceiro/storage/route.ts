/**
 * GET  /api/parceiro/storage — status público do armazenamento BYOS.
 * DELETE                     — desconecta o Google Drive da clínica.
 *
 * Nunca devolve tokens: o status vem normalizado do gateway e o DELETE revoga
 * o refresh token junto ao Google em regime best-effort.
 */

import { NextResponse } from 'next/server'
import {
  partnerErrorResponse,
  requirePartnerSession,
} from '@/lib/partner-gateway'
import {
  clearAccessTokenCache,
  getStorageStatus,
  getStorageToken,
  isStorageConfigured,
  removeStorageConfig,
  revokeGoogleAccessToken,
} from '@/lib/partner-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    const session = await requirePartnerSession(request)
    const configured = isStorageConfigured()

    // Gateway antigo (sem a feature) ou falha de leitura → "desconectado".
    const storage = await getStorageStatus(session).catch(() => null)

    return NextResponse.json(
      { configured, storage },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    return partnerErrorResponse(err)
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await requirePartnerSession(request)

    // Lê o refresh token antes de apagar a config (necessário para revogar).
    let refreshToken: string | null = null
    try {
      refreshToken = (await getStorageToken(session)).refreshToken
    } catch {
      refreshToken = null
    }

    const storage = await removeStorageConfig(session)
    clearAccessTokenCache(session.programId)

    if (refreshToken) {
      await revokeGoogleAccessToken(refreshToken)
    }

    return NextResponse.json(
      { storage },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
