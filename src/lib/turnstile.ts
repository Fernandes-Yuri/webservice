/**
 * Validação server-side do Cloudflare Turnstile.
 *
 * Política (AUD-WS02): o fail-closed existe para produção COM Turnstile configurado.
 * Mas a imagem defaulta `NEXT_PUBLIC_TURNSTILE_SITE_KEY=""` — sem site-key o widget
 * nunca renderiza, logo o token nunca existe; o fail-closed puro transformava isso
 * em LOCKOUT PERMANENTE de login em qualquer imagem buildada sem o ARG. Agora:
 *  - Turnstile ATIVO (secret configurado): exige token válido (fail-closed real).
 *  - Turnstile DESATIVADO (sem secret E sem site-key): permite e loga — a feature
 *    está off, não é pra derrubar o login.
 *  - Sem secret mas COM site-key (configuração quebrada): ainda bloqueia, porque
 *    o cliente mostra o widget e o usuário fica confuso; é um erro de deploy a ser
 *    corrigido, e o log aponta exatamente isso.
 */
export async function verifyTurnstile(
  token: string | null | undefined,
  remoteIp?: string | null
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY

  if (!secret) {
    const turnstileOff = !siteKey
    if (turnstileOff) {
      if (process.env.NODE_ENV === 'production') {
        console.warn('[turnstile] TURNSTILE_SECRET_KEY e NEXT_PUBLIC_TURNSTILE_SITE_KEY ausentes — proteção anti-robô DESATIVADA. Configure ambos para ativar.')
      } else {
        console.warn('[turnstile] TURNSTILE_SECRET_KEY ausente — verificação ignorada (dev)')
      }
      return true
    }
    // Tem site-key mas não tem secret: configuração inconsistente.
    if (process.env.NODE_ENV === 'production') {
      console.error('[turnstile] NEXT_PUBLIC_TURNSTILE_SITE_KEY configurado mas TURNSTILE_SECRET_KEY ausente — login BLOQUEADO até corrigir o secret.')
      return false
    }
    return true
  }

  if (!token || typeof token !== 'string') return false

  try {
    const form = new URLSearchParams({ secret, response: token })
    if (remoteIp) form.append('remoteip', remoteIp)
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    })
    const data = await res.json().catch(() => null)
    return data?.success === true
  } catch {
    return false
  }
}

export function turnstileFail() {
  return { success: false, message: 'Verificação anti-robô falhou. Recarregue a página e tente novamente.' }
}
