/**
 * GET /api/parceiro/storage/callback
 *
 * Retorno do OAuth 2.0 do Google:
 * 1. valida `state` (assinatura HMAC + expiração + igualdade em tempo
 *    constante com o cookie) e recupera o `code_verifier` do PKCE;
 * 2. troca o `code` por tokens no endpoint do Google;
 * 3. exige `refresh_token` (sem ele não há acesso offline à pasta);
 * 4. garante/cria a pasta raiz `BragaSaude-Documentos`;
 * 5. persiste config + tokens no gateway (que os cifra em repouso);
 * 6. limpa os cookies de handshake e redireciona para o Estúdio.
 *
 * O navegador nunca vê tokens: eles vão do Google direto para esta rota
 * server-side e de lá para o gateway.
 */

import { NextResponse } from 'next/server'
import { cookieValue, setPartnerCookie, type PartnerSession } from '@/lib/partnerAuth'
import {
  PartnerGatewayError,
  partnerErrorResponse,
  requirePartnerSession,
} from '@/lib/partner-gateway'
import {
  STORAGE_STATE_COOKIE,
  STORAGE_VERIFIER_COOKIE,
  StorageOAuthError,
  clearAccessTokenCache,
  exchangeAuthorizationCode,
  isStorageConfigured,
  oauthRedirectUri,
  safeEqualText,
  saveStorageConfig,
  verifyStorageOAuthState,
  type GoogleAuthorizationCodeResult,
} from '@/lib/partner-storage'
import {
  DEFAULT_ROOT_FOLDER_NAME,
  ensureRootFolder,
  type StorageFolder,
} from '@/lib/partner-storage-provider'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const ESTUDIO_PATH = '/parceiro/estudio'

type StorageFeedback =
  | { storage: 'connected' }
  | { storage: 'error'; reason: string }

/** Redireciona para o Estúdio sempre limpando os cookies de handshake. */
function finish(request: Request, feedback: StorageFeedback): NextResponse {
  const target = new URL(ESTUDIO_PATH, request.url)
  target.searchParams.set('storage', feedback.storage)
  if (feedback.storage === 'error') {
    target.searchParams.set('reason', feedback.reason)
  }

  const response = NextResponse.redirect(target, 302)
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('Referrer-Policy', 'no-referrer')
  setPartnerCookie(response, STORAGE_STATE_COOKIE, '', 0)
  setPartnerCookie(response, STORAGE_VERIFIER_COOKIE, '', 0)
  return response
}

/** Código curto de erro (sem segredos) para a UI. */
function shortReason(value: string | null): string {
  if (!value) return 'oauth'
  return /^[a-z_]{1,32}$/.test(value) ? value : 'oauth'
}

function gatewayFailureReason(err: PartnerGatewayError): string {
  if (err.status === 401 || err.status === 403) return 'sessao_expirada'
  if (err.status === 429) return 'aguarde'
  return 'indisponivel'
}

export async function GET(request: Request) {
  try {
    let session: PartnerSession | null = null
    try {
      session = await requirePartnerSession(request)
    } catch (err) {
      if (err instanceof PartnerGatewayError) {
        return finish(request, {
          storage: 'error',
          reason: gatewayFailureReason(err),
        })
      }
      throw err
    }
    if (!session) {
      return finish(request, { storage: 'error', reason: 'sessao_expirada' })
    }

    const url = new URL(request.url)
    const stateParam = url.searchParams.get('state') || ''
    const stateCookie = cookieValue(request, STORAGE_STATE_COOKIE) || ''
    const verifier = cookieValue(request, STORAGE_VERIFIER_COOKIE) || ''

    // State inválido/forjado/expirado ou cookie ausente → não prossegue.
    if (
      !stateParam ||
      !stateCookie ||
      !verifier ||
      !safeEqualText(stateCookie, stateParam) ||
      !verifyStorageOAuthState(stateParam)
    ) {
      return finish(request, { storage: 'error', reason: 'state_invalido' })
    }

    const errorParam = url.searchParams.get('error')
    if (errorParam) {
      return finish(request, {
        storage: 'error',
        reason: errorParam === 'access_denied' ? 'acesso_negado' : shortReason(errorParam),
      })
    }

    if (!isStorageConfigured()) {
      return finish(request, { storage: 'error', reason: 'nao_configurado' })
    }

    const code = url.searchParams.get('code') || ''
    if (!/^[A-Za-z0-9._~-]{1,2048}$/.test(code)) {
      return finish(request, { storage: 'error', reason: 'codigo_invalido' })
    }

    let tokens: GoogleAuthorizationCodeResult | null = null
    try {
      tokens = await exchangeAuthorizationCode({
        code,
        codeVerifier: verifier,
        redirectUri: oauthRedirectUri(request),
      })
    } catch (err) {
      return finish(request, {
        storage: 'error',
        reason: err instanceof StorageOAuthError ? shortReason(err.reason) : 'troca_falhou',
      })
    }
    if (!tokens) {
      return finish(request, { storage: 'error', reason: 'troca_falhou' })
    }

    // Sem refresh token não há acesso offline — a clínica teria que reconectar
    // a cada hora. `prompt=consent` no connect garante a emissão.
    if (!tokens.refreshToken) {
      return finish(request, { storage: 'error', reason: 'sem_refresh_token' })
    }

    let rootFolder: StorageFolder | null = null
    try {
      rootFolder = await ensureRootFolder({
        accessToken: tokens.accessToken,
        folderName: DEFAULT_ROOT_FOLDER_NAME,
      })
    } catch {
      return finish(request, { storage: 'error', reason: 'pasta_raiz' })
    }
    if (!rootFolder) {
      return finish(request, { storage: 'error', reason: 'pasta_raiz' })
    }

    try {
      await saveStorageConfig(session, {
        provider: 'GOOGLE_DRIVE',
        accountEmail: null,
        rootFolderId: rootFolder.folderId,
        rootFolderName: rootFolder.name,
        refreshToken: tokens.refreshToken,
        accessToken: tokens.accessToken,
        tokenExpiresAt: new Date(tokens.expiresAt).toISOString(),
      })
    } catch {
      return finish(request, { storage: 'error', reason: 'salvar_config' })
    }

    // Nova conexão pode ter trocado de conta: descarta token em memória.
    clearAccessTokenCache(session.programId)

    return finish(request, { storage: 'connected' })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
