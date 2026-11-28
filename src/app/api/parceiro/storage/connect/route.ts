/**
 * GET /api/parceiro/storage/connect
 *
 * Inicia o OAuth 2.0 do Google Drive para a clínica:
 * - gera `state` (32 hex CSPRNG + HMAC-SHA256) e PKCE S256;
 * - guarda os dois em cookies `__Host-` HttpOnly/Secure de curta duração;
 * - redireciona para o Google com o escopo MÍNIMO `drive.file`
 *   (sem e-mail/openid — o portal não pede identidade Google).
 *
 * Sem `GOOGLE_OAUTH_CLIENT_ID`/`GOOGLE_OAUTH_CLIENT_SECRET` a rota responde
 * 503 JSON e o painel mostra instrução de configuração.
 */

import { NextResponse } from 'next/server'
import { setPartnerCookie } from '@/lib/partnerAuth'
import {
  partnerErrorResponse,
  requirePartnerSession,
} from '@/lib/partner-gateway'
import {
  GOOGLE_AUTHORIZE_ENDPOINT,
  GOOGLE_DRIVE_SCOPE,
  STORAGE_OAUTH_COOKIE_MAX_AGE,
  STORAGE_STATE_COOKIE,
  STORAGE_VERIFIER_COOKIE,
  createPkcePair,
  createStorageOAuthState,
  googleOAuthClientId,
  isStorageConfigured,
  oauthRedirectUri,
} from '@/lib/partner-storage'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  try {
    await requirePartnerSession(request)

    if (!isStorageConfigured()) {
      return NextResponse.json(
        {
          detail:
            'Google Drive não configurado neste ambiente. Defina GOOGLE_OAUTH_CLIENT_ID e GOOGLE_OAUTH_CLIENT_SECRET.',
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    const state = createStorageOAuthState()
    const { verifier, challenge } = createPkcePair()
    const redirectUri = oauthRedirectUri(request)

    const params = new URLSearchParams({
      client_id: googleOAuthClientId(),
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: GOOGLE_DRIVE_SCOPE,
      access_type: 'offline',
      prompt: 'consent',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    })

    const response = NextResponse.redirect(
      `${GOOGLE_AUTHORIZE_ENDPOINT}?${params.toString()}`,
      302,
    )
    response.headers.set('Cache-Control', 'no-store')
    response.headers.set('Referrer-Policy', 'no-referrer')

    // `__Host-`: Secure + Path=/ + sem Domain (o navegador garante a origem).
    setPartnerCookie(response, STORAGE_STATE_COOKIE, state, STORAGE_OAUTH_COOKIE_MAX_AGE)
    setPartnerCookie(
      response,
      STORAGE_VERIFIER_COOKIE,
      verifier,
      STORAGE_OAUTH_COOKIE_MAX_AGE,
    )

    return response
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
