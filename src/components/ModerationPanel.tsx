'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

type IpEntry = { ip: string; reason: string; violations: number; blockedUntil: string | null }
type UserDetail = {
  profile: { id: string; full_name: string; created_at: string; session_version: number }
  family: { id: string; patient_id: string; caregiver_id: string }[]
  devices: { platform: string; role: string; is_active: boolean; last_seen_at: string }[]
  counts: { exams: number; feedbacks: number }
  restriction: { level: string; reason: string; expires_at: string | null } | null
  unavailable: string[]
}
type History = {
  data: { actor_email: string; ip: string; action: string; reason: string; created_at: string }[]
  deletions: { admin_email: string; ip_address: string; deleted_at: string; tables_affected: string }[]
  care: { actor_name: string; action_type: string; occurred_at: string }[]
}
const inputClass = 'rounded-lg border border-slate-300 px-3 py-2 text-sm w-full'
const buttonClass = 'rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50'
const date = (value: string | null) => value ? new Date(value).toLocaleString('pt-BR') : 'Sem expiração'
const uidValid = (value: string) => /^[A-Za-z0-9_-]{1,128}$/.test(value)

// Validação de UX; o Route Handler usa node:net e o gateway usa ipaddress.
export function validIp(value: string): boolean {
  const ipv4 = (text: string) => text.split('.').length === 4 && text.split('.').every(p => /^(0|[1-9]\d{0,2})$/.test(p) && Number(p) <= 255)
  if (!value.includes(':')) return ipv4(value)
  if (!/^[0-9a-fA-F:.]+$/.test(value)) return false
  let address = value
  if (address.includes('.')) {
    const tail = address.slice(address.lastIndexOf(':') + 1)
    if (!ipv4(tail)) return false
    address = address.slice(0, address.lastIndexOf(':') + 1) + '0:0'
  }
  if ((address.match(/::/g) || []).length > 1) return false
  const halves = address.split('::')
  const groups = halves.flatMap(part => part ? part.split(':') : [])
  if (!groups.every(part => /^[a-fA-F0-9]{1,4}$/.test(part))) return false
  return halves.length === 2 ? groups.length < 8 : groups.length === 8
}

async function api<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const token = sessionStorage.getItem('braga_admin_token')
  const response = await fetch(`/api/admin/${path}`, { method, cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}) })
  const data = await response.json()
  if (!response.ok) throw new Error(data.detail || 'Falha na operação administrativa.')
  return data as T
}

function Modal({ title, children, close, busy }: { title: string; children: ReactNode; close: () => void; busy: boolean }) {
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    ref.current?.focus()
    return () => previous?.focus()
  }, [])
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onKeyDown={e => {
    if (e.key === 'Escape' && !busy) close()
    if (e.key === 'Tab') {
      const items = ref.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled)')
      if (!items?.length) { e.preventDefault(); return }
      const first = items[0], last = items[items.length - 1]
      if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus() }
    }
  }}>
    <section ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-lg space-y-4 overflow-auto rounded-2xl bg-white p-6 shadow-xl">
      <h3 className="text-lg font-bold">{title}</h3>{children}
      <button disabled={busy} onClick={close} className="rounded-lg border px-4 py-2">Cancelar</button>
    </section>
  </div>
}

function HistoryView({ history }: { history: History | null }) {
  if (!history) return null
  return <section className="space-y-3 rounded-xl border p-4"><h3 className="font-bold">Histórico</h3>
    {!history.data.length && !history.deletions.length && !history.care.length && <p>Sem registros.</p>}
    {history.data.map((r, i) => <p key={`m${i}`} className="border-b pb-2 text-sm">{date(r.created_at)} · {r.actor_email} · {r.action}<br />{r.reason} · IP do operador: {r.ip}</p>)}
    {history.deletions.map((r, i) => <p key={`d${i}`} className="text-sm">{date(r.deleted_at)} · {r.admin_email} · Exclusão · IP: {r.ip_address}<br />{r.tables_affected}</p>)}
    {history.care.map((r, i) => <p key={`c${i}`} className="text-sm">{date(r.occurred_at)} · {r.actor_name} · {r.action_type}</p>)}
  </section>
}

export function BlockedIpsPanel() {
  const [rows, setRows] = useState<IpEntry[]>([])
  const [search, setSearch] = useState('')
  const [checkIp, setCheckIp] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [modal, setModal] = useState<'block' | string | null>(null)
  const [ip, setIp] = useState('')
  const [reason, setReason] = useState('')
  const [preset, setPreset] = useState('1440')
  const [custom, setCustom] = useState(1440)
  const [history, setHistory] = useState<History | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const minutes = preset === 'custom' ? custom : Number(preset)
  const load = useCallback(async () => {
    try { const data = await api<{ data: IpEntry[] }>('blocked-ips'); setRows(data.data); setError('') }
    catch (e) { setError(e instanceof Error ? e.message : 'Falha de comunicação.') }
  }, [])
  useEffect(() => { const initial = setTimeout(() => { void load() }, 0); const ticker = setInterval(() => setNow(Date.now()), 30000); return () => { clearTimeout(initial); clearInterval(ticker) } }, [load])
  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setMessage('')
    try { await action() } catch (e) { setError(e instanceof Error ? e.message : 'Falha de comunicação.') } finally { setBusy(false) }
  }
  return <section className="space-y-4 rounded-2xl border bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">Segurança · IPs bloqueados</h2>
      <button className={buttonClass} disabled={busy} onClick={() => { setIp(''); setReason(''); setError(''); setModal('block') }}>Bloquear IP</button></div>
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}
    {message && <p role="status" className="rounded-lg bg-emerald-50 p-3">{message}</p>}
    <div className="flex flex-wrap gap-2"><input aria-label="IP para checar" className={inputClass + ' max-w-xs'} value={checkIp} onChange={e => setCheckIp(e.target.value)} placeholder="IPv4 ou IPv6" />
      <button className={buttonClass} disabled={busy || !validIp(checkIp)} onClick={() => void run(async () => { const r = await api<{ blocked: boolean }>(`blocked-ips/check?ip=${encodeURIComponent(checkIp)}`); setMessage(`${checkIp}: ${r.blocked ? 'bloqueado' : 'liberado'}`) })}>Checar</button>
      <button disabled={busy || !validIp(checkIp)} className="rounded-lg border px-4 py-2" onClick={() => void run(async () => setHistory(await api<History>(`moderation-history?ip=${encodeURIComponent(checkIp)}`)))}>Histórico do IP</button>
      <button disabled={busy} className="rounded-lg border px-4 py-2" onClick={() => void load()}>Atualizar</button></div>
    <input aria-label="Buscar por IP" className={inputClass} placeholder="Buscar por IP na lista" value={search} onChange={e => setSearch(e.target.value)} />
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['IP', 'Status', 'Tempo restante', 'Expiração', 'Motivo', 'Violações', 'Ações'].map(c => <th key={c} className="p-2">{c}</th>)}</tr></thead>
      <tbody>{[...rows].sort((a, b) => Date.parse(b.blockedUntil || '') - Date.parse(a.blockedUntil || '')).filter(r => r.ip.includes(search)).map(r => {
        const remaining = Math.max(0, Date.parse(r.blockedUntil || '') - now)
        return <tr key={r.ip} className="border-t"><td className="p-2 font-mono">{r.ip}</td><td><span className={`rounded-full px-2 py-1 ${remaining > 0 ? 'bg-red-50 text-red-700' : 'bg-slate-100'}`}>{remaining > 0 ? 'Ativo' : 'Expirado'}</span></td>
          <td>{remaining > 0 ? `${Math.ceil(remaining / 60000)} min` : '0 min'}</td><td>{date(r.blockedUntil)}</td><td className="max-w-xs break-words p-2">{r.reason}</td><td>{r.violations}</td>
          <td className="space-x-2 whitespace-nowrap"><button disabled={busy} onClick={() => { setError(''); setModal(r.ip) }} className="text-red-700 underline">Desbloquear</button>
            <button disabled={busy} onClick={() => void run(async () => setHistory(await api<History>(`moderation-history?ip=${encodeURIComponent(r.ip)}`)))} className="underline">Histórico</button></td></tr>
      })}</tbody></table>{!rows.length && <p className="p-4 text-slate-500">Nenhum IP listado.</p>}</div>
    <HistoryView history={history} />
    {modal && <Modal title={modal === 'block' ? 'Bloquear IP' : `Desbloquear ${modal} agora?`} close={() => setModal(null)} busy={busy}>
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {modal === 'block' ? <form className="space-y-3" onSubmit={e => { e.preventDefault(); void run(async () => { await api('blocked-ips', 'POST', { ip, reason, minutes }); setModal(null); await load() }) }}>
        <label className="block">IP<input autoFocus required className={inputClass} value={ip} onChange={e => setIp(e.target.value)} /></label>
        {ip && !validIp(ip) && <p className="text-red-700">IP inválido.</p>}
        <label className="block">Motivo<textarea required maxLength={500} className={inputClass} value={reason} onChange={e => setReason(e.target.value)} /></label>
        <label className="block">Duração<select className={inputClass} value={preset} onChange={e => setPreset(e.target.value)}><option value="1440">24 horas</option><option value="10080">7 dias</option><option value="43200">30 dias</option><option value="custom">Personalizada</option></select></label>
        {preset === 'custom' && <label className="block">Minutos<input type="number" min={1} max={43200} required className={inputClass} value={custom} onChange={e => setCustom(Number(e.target.value))} /></label>}
        <p>{Number.isInteger(minutes) && minutes >= 1 && minutes <= 43200 ? `Vai expirar em ${date(new Date(now + minutes * 60000).toISOString())}` : 'Informe de 1 a 43200 minutos.'}</p>
        <button className={buttonClass} disabled={busy || !validIp(ip) || !reason.trim() || !Number.isInteger(minutes) || minutes < 1 || minutes > 43200}>Confirmar bloqueio</button>
      </form> : <button className={buttonClass} disabled={busy} onClick={() => void run(async () => { await api(`blocked-ips?ip=${encodeURIComponent(modal)}`, 'DELETE'); setModal(null); await load() })}>Confirmar desbloqueio</button>}
    </Modal>}
  </section>
}

export function UserModerationPanel() {
  const [uid, setUid] = useState('')
  const [target, setTarget] = useState('')
  const [detail, setDetail] = useState<UserDetail | null>(null)
  const [history, setHistory] = useState<History | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [modal, setModal] = useState<'restrict' | 'delete' | 'remove' | null>(null)
  const [level, setLevel] = useState('no-sync')
  const [reason, setReason] = useState('')
  const [minutes, setMinutes] = useState('')
  const [step, setStep] = useState(1)
  const [confirmUid, setConfirmUid] = useState('')
  const [acknowledged, setAcknowledged] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => {
      const value = new URLSearchParams(window.location.search).get('userId')
      if (value && uidValid(value)) setUid(value)
    }, 0)
    return () => clearTimeout(timer)
  }, [])
  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setNotice('')
    try { await action() } catch (e) { setError(e instanceof Error ? e.message : 'Falha de comunicação.') } finally { setBusy(false) }
  }
  async function refresh(userId: string) {
    const data = await api<UserDetail>(`user-moderation?userId=${encodeURIComponent(userId)}`)
    setDetail(data); setTarget(userId)
    setHistory(await api<History>(`moderation-history?userId=${encodeURIComponent(userId)}`))
  }
  return <section className="space-y-4 rounded-2xl border bg-white p-5">
    <h2 className="text-xl font-bold">Usuários · Moderação por ID</h2><p className="text-sm text-slate-500">Todas as ações usam o Firebase UID da conta.</p>
    <form className="flex gap-2" onSubmit={e => { e.preventDefault(); setDetail(null); setHistory(null); if (!uidValid(uid)) { setError('Use o UID da conta.'); return } void run(() => refresh(uid)) }}>
      <input aria-label="Firebase UID" autoComplete="off" maxLength={128} className={inputClass} value={uid} onChange={e => { setUid(e.target.value); setDetail(null); setHistory(null) }} placeholder="Firebase UID" /><button disabled={busy} className={buttonClass}>Consultar</button>
      <button type="button" disabled={busy || !uidValid(uid)} className="rounded-lg border px-4 py-2" onClick={() => void run(async () => setHistory(await api<History>(`moderation-history?userId=${encodeURIComponent(uid)}`)))}>Histórico</button></form>
    {uid && !uidValid(uid) && <p className="text-red-700">Use o UID. Nome e e-mail não são aceitos.</p>}
    {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-red-800">{error}</p>}{notice && <p role="status" className="rounded-lg bg-amber-50 p-3">{notice}</p>}
    {detail && <>
      <div className="rounded-xl bg-slate-50 p-4"><p className="break-all font-mono">UID: {detail.profile.id}</p><p>Nome: {detail.profile.full_name}</p><p>Criado em: {date(detail.profile.created_at)}</p>
        <p>Versão da sessão: {detail.profile.session_version} · Exames: {detail.counts.exams} · Feedbacks: {detail.counts.feedbacks}</p>
        <p>Restrição: {detail.restriction ? `${detail.restriction.level} · ${detail.restriction.reason} · ${date(detail.restriction.expires_at)}` : 'Sem restrição ativa'}</p>
        {detail.unavailable.map(text => <p key={text} className="mt-2 text-sm text-slate-500">{text}</p>)}</div>
      <h3 className="font-bold">Vínculos familiares ativos ({detail.family.length})</h3>{detail.family.map(r => <p className="break-all text-sm" key={r.id}>Paciente: {r.patient_id} · Cuidador: {r.caregiver_id}</p>)}
      <h3 className="font-bold">Dispositivos push ({detail.devices.length})</h3>{detail.devices.map((r, i) => <p className="text-sm" key={i}>{r.platform} · {r.role} · {r.is_active ? 'Ativo' : 'Inativo'} · Última presença: {date(r.last_seen_at)}</p>)}
      <div className="flex flex-wrap gap-3"><button className={buttonClass} disabled={busy} onClick={() => { setReason(''); setModal('restrict') }}>Restringir</button>
        <button className="rounded-lg border px-4 py-2" disabled={busy || !detail.restriction} onClick={() => setModal('remove')}>Remover restrição</button>
        <button className="rounded-lg bg-red-700 px-4 py-2 text-white" disabled={busy} onClick={() => { setStep(1); setConfirmUid(''); setAcknowledged(false); setModal('delete') }}>Excluir por UID</button></div>
    </>}
    <HistoryView history={history} />
    {modal && <Modal title={modal === 'restrict' ? 'Restringir usuário' : modal === 'remove' ? 'Remover restrição' : 'Excluir conta por UID'} close={() => setModal(null)} busy={busy}>
      <p className="break-all font-mono">UID: {target}</p>{error && <p role="alert" className="text-red-700">{error}</p>}
      {modal === 'restrict' ? <form className="space-y-3" onSubmit={e => { e.preventDefault(); void run(async () => { await api('user-restrictions', 'POST', { userId: target, level, reason, ...(minutes ? { minutes: Number(minutes) } : {}) }); setModal(null); await refresh(target) }) }}>
        <p className="text-sm">Sessões anteriores serão revogadas. A conta precisará entrar novamente para acessar as ações permitidas.</p>
        <label className="block">Nível<select className={inputClass} value={level} onChange={e => setLevel(e.target.value)}><option value="read-only">Somente leitura</option><option value="no-sync">Sem sincronização</option><option value="suspended">Suspenso</option></select></label>
        <label className="block">Motivo<textarea required maxLength={500} className={inputClass} value={reason} onChange={e => setReason(e.target.value)} /></label>
        <label className="block">Expiração em minutos (opcional)<input className={inputClass} type="number" min={1} max={43200} value={minutes} onChange={e => setMinutes(e.target.value)} /></label>
        <button className={buttonClass} disabled={busy || !reason.trim()}>Confirmar restrição</button>
      </form> : modal === 'remove' ? <button disabled={busy} className={buttonClass} onClick={() => void run(async () => { await api(`user-restrictions?userId=${encodeURIComponent(target)}`, 'DELETE'); setModal(null); await refresh(target) })}>Confirmar remoção</button> : step === 1 ? <>
        <p>Esta ação apaga os dados da conta e é irreversível. Confira o UID antes de continuar.</p><button className={buttonClass} onClick={() => setStep(2)}>Continuar para confirmação</button>
      </> : <div className="space-y-3"><label className="block">Digite o UID para confirmar<input autoFocus className={inputClass} value={confirmUid} onChange={e => setConfirmUid(e.target.value)} /></label>
        <label className="flex gap-2"><input type="checkbox" checked={acknowledged} onChange={e => setAcknowledged(e.target.checked)} /><span>Entendo que apaga profiles, feedbacks, tokens, arquivos e registra em user_deletion_logs com meu e-mail e IP.</span></label>
        <button className="rounded-lg bg-red-700 px-4 py-2 text-white disabled:opacity-50" disabled={busy || confirmUid !== target || !acknowledged} onClick={() => void run(async () => {
          const result = await api<{ deleted: boolean; storageCleanupPending: boolean }>('delete-user-data', 'POST', { userId: target, confirmUid, acknowledged })
          if (!result.deleted) throw new Error('Exclusão não confirmada.')
          setModal(null); setDetail(null); setNotice(result.storageCleanupPending ? 'Expurgo de arquivos na fila, nova tentativa automática.' : 'Conta excluída.')
          setHistory(await api<History>(`moderation-history?userId=${encodeURIComponent(target)}`))
        })}>Excluir definitivamente</button></div>}
    </Modal>}
  </section>
}
