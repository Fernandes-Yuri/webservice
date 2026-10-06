'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

type Activity = {
  target: string; requests: number; refused: number; peak_per_minute: number
  score: number; level: 'normal' | 'attention' | 'high'; reasons: string[]
  ips: string[]; uids: string[]; countries: string[]; regions: string[]
  first_seen: string; last_seen: string
}
type Event = {
  request_id: string; occurred_at: string; ip: string; user_id: string | null
  country: string | null; region: string | null; route: string; method: string
  status: number; duration_ms: number; reason: string; app_version: string | null
  source: string; connection_ip: string; ray_id: string | null
}
type Health = { queued: number; capacity: number; dropped: number; persisted: number; lastFlush: string | null; error: string | null; scope: string }
type ActivityResponse = { data: Activity[]; telemetry: Health | null }
const buttonClass = 'rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold disabled:opacity-50'
const date = (value: string) => new Date(value).toLocaleString('pt-BR')
const label = { normal: 'Normal', attention: 'Atenção', high: 'Alto risco' }
const badge = { normal: 'bg-slate-100 text-slate-700', attention: 'bg-amber-100 text-amber-800', high: 'bg-red-100 text-red-800' }

function ConfirmDialog({ children, busy, close }: { children: ReactNode; busy: boolean; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return <dialog ref={ref} aria-label="Confirmar bloqueio de IP" onCancel={e => { e.preventDefault(); if (!busy) close() }}
    className="fixed inset-0 z-50 m-auto w-full max-w-lg rounded-2xl border bg-white p-6 shadow-2xl backdrop:bg-black/40">{children}</dialog>
}

async function api<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const token = sessionStorage.getItem('braga_admin_token')
  const response = await fetch(`/api/admin/${path}`, { method, cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json()
  if (!response.ok) throw new Error(data.detail || 'Não foi possível consultar a atividade.')
  return data as T
}

export default function SecurityActivityPanel() {
  const [group, setGroup] = useState<'ip' | 'uid'>('ip')
  const [minutes, setMinutes] = useState('60')
  const [rows, setRows] = useState<Activity[]>([])
  const [health, setHealth] = useState<Health | null>(null)
  const [search, setSearch] = useState('')
  const [level, setLevel] = useState('all')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [events, setEvents] = useState<Event[] | null>(null)
  const [eventTitle, setEventTitle] = useState('')
  const [blockIp, setBlockIp] = useState<string | null>(null)
  const [reason, setReason] = useState('')
  const [duration, setDuration] = useState('1440')

  const load = useCallback(async () => {
    try {
      const data = await api<ActivityResponse>(`security-activity?groupBy=${group}&minutes=${minutes}`)
      setRows(data.data); setHealth(data.telemetry); setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de comunicação.') }
    finally { setLoading(false) }
  }, [group, minutes])

  useEffect(() => {
    const first = setTimeout(() => { void load() }, 0)
    const timer = setInterval(() => { if (!document.hidden) void load() }, 30000)
    return () => { clearTimeout(first); clearInterval(timer) }
  }, [load])

  async function showEvents(row?: Activity) {
    setBusy(true); setError(''); setEvents(null)
    try {
      const query = new URLSearchParams({ minutes })
      if (row) query.set(group === 'ip' ? 'ip' : 'userId', row.target)
      const result = await api<{ data: Event[] }>(`security-events?${query}`)
      setEvents(result.data); setEventTitle(row ? row.target : 'Últimos eventos recebidos')
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha de comunicação.') }
    finally { setBusy(false) }
  }

  const filtered = rows.filter(row => (level === 'all' || row.level === level) &&
    [row.target, ...row.ips, ...row.uids, ...row.countries, ...row.regions].join(' ').toLowerCase().includes(search.toLowerCase()))

  return <section className="space-y-5 rounded-2xl border bg-white p-5">
    <header><h2 className="text-xl font-bold">Segurança · Atividade suspeita</h2>
      <p className="mt-1 text-sm text-slate-500">Sinais recebidos pela API, inclusive do app. Atualização a cada 30 segundos. As ações são decididas pelo operador.</p></header>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3">{notice}</p>}
    {(health?.error || (health?.dropped || 0) > 0) && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-amber-900">Coleta parcial: {health?.dropped || 0} registros descartados desde o início deste processo. {health?.error}</p>}
    <div className="flex flex-wrap items-end gap-3">
      <label className="text-sm">Agrupar por<select className="ml-2 rounded-lg border p-2" value={group} onChange={e => { setGroup(e.target.value as 'ip' | 'uid'); setEvents(null) }}><option value="ip">IP</option><option value="uid">UID autenticado</option></select></label>
      <label className="text-sm">Período<select className="ml-2 rounded-lg border p-2" value={minutes} onChange={e => { setMinutes(e.target.value); setEvents(null) }}><option value="15">15 minutos</option><option value="60">1 hora</option><option value="360">6 horas</option><option value="1440">24 horas</option></select></label>
      <label className="text-sm">Risco<select className="ml-2 rounded-lg border p-2" value={level} onChange={e => setLevel(e.target.value)}><option value="all">Todos</option><option value="high">Alto risco</option><option value="attention">Atenção</option><option value="normal">Normal</option></select></label>
      <button className={buttonClass} disabled={busy} onClick={() => void load()}>Atualizar</button>
      <button className={buttonClass} disabled={busy} onClick={() => void showEvents()}>Últimos eventos</button>
    </div>
    <input aria-label="Buscar IP, UID ou região" className="w-full rounded-lg border p-3 text-sm" value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar IP, UID, país ou região" />
    <p className="text-xs text-slate-500">Grupos exibidos: {rows.length} (máximo 100). Risco calculado nos últimos 15 minutos e reduzido com o tempo; atenção a partir de 20 pontos, alto risco a partir de 60. Volume sozinho não indica ataque. Localização aproximada.</p>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['IP / UID', 'Risco', 'Localização', 'Tráfego', 'Motivos', 'Última atividade', 'Ações'].map(title => <th key={title} className="p-3">{title}</th>)}</tr></thead>
      <tbody>{filtered.map(row => <tr key={row.target} className="border-t align-top">
        <td className="max-w-xs break-all p-3 font-mono">{row.target}{group === 'ip' && row.uids.map(uid => <p key={uid} className="mt-1 text-xs text-slate-500">UID: {uid}</p>)}</td>
        <td className="p-3"><span className={`whitespace-nowrap rounded-full px-2 py-1 ${badge[row.level]}`}>{label[row.level]}</span><p className="mt-2 text-xs">{row.score.toFixed(1)} pontos</p></td>
        <td className="p-3">{row.countries.length ? row.countries.join(', ') : 'Não disponível'}{row.regions.length > 0 && <p>{row.regions.join(', ')}</p>}</td>
        <td className="whitespace-nowrap p-3">{row.requests} requisições<br />{row.refused} recusas<br />Pico: {row.peak_per_minute}/min</td>
        <td className="min-w-56 p-3">{row.reasons.map(text => <p key={text} className="mb-1">{text}</p>)}</td>
        <td className="whitespace-nowrap p-3">{date(row.last_seen)}<p className="text-xs text-slate-500">Primeira: {date(row.first_seen)}</p></td>
        <td className="space-y-2 p-3"><button className={buttonClass} disabled={busy} onClick={() => void showEvents(row)}>Histórico</button>
          {group === 'ip' && !['127.0.0.1', '::1', 'unknown'].includes(row.target) && <button className={buttonClass + ' text-red-700'} disabled={busy} onClick={() => { setBlockIp(row.target); setReason(''); setError('') }}>Bloquear IP</button>}
          {(group === 'uid' ? [row.target] : row.uids).map(uid => <Link className="block text-emerald-800 underline" key={uid} href={`/dashboard/moderacao?userId=${encodeURIComponent(uid)}`}>Moderar UID</Link>)}
        </td></tr>)}</tbody></table>
      {!filtered.length && <p className="p-5 text-slate-500">{loading ? 'Carregando atividade…' : 'Nenhum grupo com sinal corresponde aos filtros. Use Últimos eventos para consultar também os acessos normais.'}</p>}
    </div>
    {health && <p className="text-xs text-slate-500">Fila: {health.queued}/{health.capacity} · Persistidos neste processo: {health.persisted} · Última gravação: {health.lastFlush ? date(health.lastFlush) : 'Aguardando eventos'}<br />{health.scope}</p>}
    {events && <section className="space-y-3 rounded-xl border p-4"><h3 className="break-all font-bold">Histórico · {eventTitle}</h3>
      <p className="text-xs text-slate-500">Últimos 100 eventos no período selecionado. Caminhos mostram o template da rota; valores de payload e query não são armazenados.</p>
      {!events.length && <p>Sem eventos no período.</p>}
      {events.map(event => <article className="space-y-1 border-t pt-3 text-sm" key={event.request_id}><p>{date(event.occurred_at)} · {event.method} {event.route} · HTTP {event.status} · {event.duration_ms} ms</p>
        <p className="break-all">IP: {event.ip} · UID: {event.user_id || 'Sem identidade autenticada'} · Origem: {event.source} · País/região: {[event.country, event.region].filter(Boolean).join(' / ') || 'Não disponível'}</p>
        <p>{event.reason}</p><p className="break-all text-xs text-slate-500">Conexão ao gateway: {event.connection_ip} · Versão declarada: {event.app_version || 'Não informada'} · Requisição: {event.request_id}{event.ray_id ? ` · Ray: ${event.ray_id}` : ''}</p></article>)}
    </section>}
    {blockIp && <ConfirmDialog busy={busy} close={() => setBlockIp(null)}>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); setBusy(true); setError(''); void api('blocked-ips', 'POST', { ip: blockIp, reason, minutes: Number(duration) }).then(() => { setNotice(`IP ${blockIp} bloqueado no gateway.`); setBlockIp(null); return load() }).catch(e => setError(e instanceof Error ? e.message : 'Falha no bloqueio.')).finally(() => setBusy(false)) }}>
        <h3 className="break-all text-lg font-bold">Bloquear {blockIp}?</h3>{error && <p role="alert" className="text-red-700">{error}</p>}
        <label className="block">Motivo<textarea required maxLength={500} className="mt-1 w-full rounded-lg border p-2" value={reason} onChange={e => setReason(e.target.value)} /></label>
        <label className="block">Duração<select className="ml-2 rounded-lg border p-2" value={duration} onChange={e => setDuration(e.target.value)}><option value="1440">24 horas</option><option value="10080">7 dias</option><option value="43200">30 dias</option></select></label>
        <button className={buttonClass + ' text-red-700'} disabled={busy || !reason.trim()}>Confirmar bloqueio</button><button type="button" className={buttonClass + ' ml-2'} disabled={busy} onClick={() => setBlockIp(null)}>Cancelar</button>
      </form>
    </ConfirmDialog>}
  </section>
}
