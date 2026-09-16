import { pool } from '@/lib/db'

// ATENÇÃO: 177.104.200.128 é o IP residencial do próprio operador (Graja Fibra).
// O flood de 13/09/2026 partiu da rede local (aba em loop). NÃO incluir aqui = self-lockout.
// A lista autoritativa fica na tabela blocked_ips (gerenciada via /api/admin/blocked-ips).
// Sincronize aqui quando banir um IP novo pelo painel.
export const STATIC_BLOCKED_IPS = new Set<string>([
])

export interface BlockEntry {
  ip: string
  reason: string | null
  auto_blocked: boolean
  request_count: number
  first_seen: string
  last_seen: string
  blocked_until: string | null
  created_at: string
}

let tablesEnsured = false
export async function ensureSecurityTables(): Promise<void> {
  if (tablesEnsured) return
  await pool.query(`
    CREATE TABLE IF NOT EXISTS blocked_ips (
      ip             VARCHAR(64)  PRIMARY KEY,
      reason         TEXT,
      auto_blocked   BOOLEAN      NOT NULL DEFAULT FALSE,
      request_count  INTEGER      NOT NULL DEFAULT 0,
      first_seen     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
      last_seen      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
      blocked_until  TIMESTAMPTZ,
      created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_blocked_ips_until ON blocked_ips (blocked_until);
  `)
  tablesEnsured = true
}

// Cache em memória da blocklist (evita 1 query PG por request)
let cache: { at: number; ips: Map<string, number> } = { at: 0, ips: new Map() }
const CACHE_TTL_MS = 30_000

async function loadCache(): Promise<Map<string, number>> {
  const now = Date.now()
  if (now - cache.at < CACHE_TTL_MS) return cache.ips
  await ensureSecurityTables()
  // Limpa bans expirados de forma oportunista
  await pool.query(`DELETE FROM blocked_ips WHERE blocked_until IS NOT NULL AND blocked_until < NOW()`).catch(() => {})
  const res = await pool.query(`SELECT ip, EXTRACT(EPOCH FROM COALESCE(blocked_until, NOW() + INTERVAL '100 years')) * 1000 AS until_ms FROM blocked_ips`)
  const m = new Map<string, number>()
  for (const row of res.rows) m.set(row.ip as string, Number(row.until_ms))
  cache = { at: now, ips: m }
  return m
}

export async function isIpBlocked(ip: string): Promise<boolean> {
  if (!ip || ip === '127.0.0.1' || ip === 'unknown') return false
  if (STATIC_BLOCKED_IPS.has(ip)) return true
  try {
    const m = await loadCache()
    const until = m.get(ip)
    if (until === undefined) return false
    if (until < Date.now()) {
      cache.ips.delete(ip)
      return false
    }
    return true
  } catch {
    return false // fail-open na checagem (o rate-limit por rota continua valendo)
  }
}

// Contador em memória para auto-ban (janela deslizante simples)
const hits = new Map<string, { count: number; windowStart: number }>()
const AUTO_BAN_THRESHOLD = 120 // req/min por IP nas rotas instrumentadas
const AUTO_BAN_WINDOW_MS = 60_000

export async function recordHit(ip: string, path: string): Promise<{ banned: boolean }> {
  if (!ip || ip === 'unknown') return { banned: false }
  const now = Date.now()
  const rec = hits.get(ip)
  if (!rec || now - rec.windowStart > AUTO_BAN_WINDOW_MS) {
    hits.set(ip, { count: 1, windowStart: now })
    // Upset leve: registra que o IP foi visto (sem bloquear)
    ensureSecurityTables()
      .then(() => pool.query(
        `INSERT INTO blocked_ips (ip, reason, request_count, last_seen)
         VALUES ($1, $2, 1, NOW())
         ON CONFLICT (ip) DO UPDATE SET request_count = blocked_ips.request_count + 1, last_seen = NOW()`,
        [ip, `observado em ${path}`.slice(0, 200)]
      ).catch(() => {}))
      .catch(() => {})
    return { banned: false }
  }
  rec.count++
  if (rec.count === AUTO_BAN_THRESHOLD + 1) {
    await banIp(ip, `auto-ban: ${rec.count} req/min em ${path}`, 60).catch(() => {})
    console.warn(`[security] auto-ban ${ip} após ${rec.count} req/min em ${path}`)
    return { banned: true }
  }
  return { banned: false }
}

export async function banIp(ip: string, reason: string, minutes: number | null): Promise<void> {
  await ensureSecurityTables()
  const until = minutes === null ? null : new Date(Date.now() + minutes * 60_000).toISOString()
  await pool.query(
    `INSERT INTO blocked_ips (ip, reason, auto_blocked, blocked_until, last_seen)
     VALUES ($1, $2, TRUE, $3::timestamptz, NOW())
     ON CONFLICT (ip) DO UPDATE SET reason = EXCLUDED.reason, auto_blocked = TRUE,
       blocked_until = EXCLUDED.blocked_until, last_seen = NOW()`,
    [ip, reason.slice(0, 500), until]
  )
  cache.at = 0 // invalida cache
}

export async function unbanIp(ip: string): Promise<void> {
  await ensureSecurityTables()
  await pool.query(`DELETE FROM blocked_ips WHERE ip = $1`, [ip])
  cache.at = 0
}

export async function listBans(limit = 100): Promise<BlockEntry[]> {
  await ensureSecurityTables()
  const res = await pool.query(
    `SELECT ip, reason, auto_blocked, request_count, first_seen, last_seen, blocked_until, created_at
     FROM blocked_ips ORDER BY last_seen DESC LIMIT $1`,
    [limit]
  )
  return res.rows as BlockEntry[]
}
