import { blockIp, unblockIp, checkBlockedIp } from '@/lib/gateway'

const cache = new Map<string, { until: number; blocked: boolean }>()
const hits = new Map<string, { count: number; startedAt: number }>()
const localBans = new Map<string, number>()
const WINDOW_MS = 60_000
const CACHE_MS = 30_000

export async function isIpBlocked(ip: string): Promise<boolean> {
  if (!ip || ip === 'unknown' || ip === '127.0.0.1' || ip === '::1') return false
  const localUntil = localBans.get(ip)
  if (localUntil && localUntil > Date.now()) return true
  localBans.delete(ip)
  const entry = cache.get(ip)
  if (entry && entry.until > Date.now()) return entry.blocked
  try {
    const blocked = await checkBlockedIp(ip)
    if (cache.size >= 5000) cache.clear()
    cache.set(ip, { blocked, until: Date.now() + CACHE_MS })
    return blocked
  } catch {
    // Fail-closed: falha/timeout do gateway NÃO pode liberar um IP
    // potencialmente banido. Não cacheamos a indisponibilidade — a próxima
    // requisição volta a consultar o gateway assim que ele estiver online.
    return true
  }
}
export async function recordHit(ip: string, _path: string): Promise<{ banned: boolean }> {
  if (!ip || ip === 'unknown' || ip === '127.0.0.1' || ip === '::1') return { banned: false }
  const now = Date.now()
  for (const [key, entry] of hits) if (now - entry.startedAt > WINDOW_MS) hits.delete(key)
  const entry = hits.get(ip) || { count: 0, startedAt: now }
  entry.count++
  hits.set(ip, entry)
  // Observação fica apenas no contador; a primeira requisição nunca grava um bloqueio.
  if (entry.count === 121) {
    // Defesa automática do portal não se passa por operador administrativo.
    // Mantém o mesmo limite/prazo local; bloqueio manual do origin exige identidade.
    for (const [key, until] of localBans) if (until <= now) localBans.delete(key)
    localBans.set(ip, now + 60 * WINDOW_MS)
    return { banned: true }
  }
  return { banned: false }
}
export async function banIp(ip: string, reason: string, minutes = 1440, email: string): Promise<void> {
  await blockIp(ip, reason.slice(0, 500), minutes, email)
  cache.set(ip, { blocked: true, until: Date.now() + Math.min(CACHE_MS, minutes * WINDOW_MS) })
}
export async function unbanIp(ip: string, email: string): Promise<void> {
  await unblockIp(ip, email)
  cache.delete(ip)
  hits.delete(ip)
}
