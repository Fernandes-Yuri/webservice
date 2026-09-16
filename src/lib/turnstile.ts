/**
 * Validação server-side do Cloudflare Turnstile.
 * Fail-closed em produção (sem secret ou sem token = bloqueia).
 * Sem secret fora de produção = permite (dev local sem chaves).
 */
export async function verifyTurnstile(
  token: string | null | undefined,
  remoteIp?: string | null
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY

  if (!secret) {
    if (process.env.NODE_ENV === 'production') return false
    console.warn('[turnstile] TURNSTILE_SECRET_KEY ausente — verificação ignorada (dev)')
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
