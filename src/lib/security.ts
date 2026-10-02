import { blockIp, unblockIp, checkBlockedIp } from '@/lib/gateway'

const cache = new Map<string, { until: number; blocked: boolean }>()
const hits = new Map<string, { count: number; startedAt: number }>()
const WINDOW_MS = 60_000
const CACHE_MS = 30_000

export async function isIpBlocked(ip: string): Promise<boolean> {
  if (!ip || ip === 'unknown' || ip === '127.0.0.1' || ip === '::1') return false
  const entry = cache.get(ip)
  if (entry && entry.until > Date.now()) return entry.blocked
  try {
    const blocked = await checkBlockedIp(ip)
    if (cache.size >= 5000) cache.clear()
    cache.set(ip, { blocked, until: Date.now() + CACHE_MS })
    return blocked
  } catch { return false } // Limites locais continuam ativos durante falha do gateway.
}
export async function recordHit(ip: string, path: string): Promise<{ banned: boolean }> {
  if (!ip || ip === 'unknown' || ip === '127.0.0.1' || ip === '::1') return { banned: false }
  const now = Date.now()
  for (const [key, entry] of hits) if (now - entry.startedAt > WINDOW_MS) hits.delete(key)
  const entry = hits.get(ip) || { count: 0, startedAt: now }
  entry.count++
  hits.set(ip, entry)
  // Observação fica apenas no contador; a primeira requisição nunca grava um bloqueio.
  if (entry.count === 121) {
    await banIp(ip, `auto-ban: limite de requisições em ${path}`, 60)
    return { banned: true }
  }
  return { banned: false }
}
export async function banIp(ip: string, reason: string, minutes = 1440): Promise<void> {
  await blockIp(ip, reason.slice(0, 500), minutes)
  cache.set(ip, { blocked: true, until: Date.now() + Math.min(CACHE_MS, minutes * WINDOW_MS) })
}
export async function unbanIp(ip: string): Promise<void> {
  await unblockIp(ip)
  cache.delete(ip)
  hits.delete(ip)
}
