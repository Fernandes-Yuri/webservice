'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Flag, RefreshCw } from 'lucide-react'

type ReportStatus = 'pending' | 'dismissed' | 'removed'
type Report = {
  id: string; post_id: string; author_id: string; author_name: string; author_nickname: string | null
  reported_by: string; reason: string; details: string | null; status: ReportStatus
  title: string; description: string | null; is_visible: boolean
  created_at: string; post_created_at: string; reviewed_at: string | null; reviewed_by: string | null
}
type Page = { data: Report[]; has_more: boolean }
const reasons: Record<string, string> = {
  offensive: 'Ofensa ou desrespeito', misinformation: 'Informação médica prejudicial ou falsa',
  spam: 'Spam ou propaganda', other: 'Outro motivo',
}
const statuses: Record<ReportStatus, string> = { pending: 'Pendentes', dismissed: 'Descartadas', removed: 'Removidas' }
const limit = 20
const button = 'min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50'
const date = (value: string) => new Date(value).toLocaleString('pt-BR')

async function api<T>(path: string, method = 'GET', body?: object, signal?: AbortSignal): Promise<T> {
  const token = sessionStorage.getItem('braga_admin_token')
  const response = await fetch(`/api/admin/${path}`, {
    method, signal, cache: 'no-store', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(typeof data.detail === 'string' ? data.detail : 'Não foi possível concluir a operação.')
  return data as T
}

export default function SocialReportsPanel() {
  const [status, setStatus] = useState<ReportStatus>('pending')
  const [offset, setOffset] = useState(0)
  const [page, setPage] = useState<Page>({ data: [], has_more: false })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const actionInFlight = useRef(false)
  const [refresh, setRefresh] = useState(0)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    const task = setTimeout(() => {
      setLoading(true)
      setError('')
      void api<Page>(`social-reports?status=${status}&limit=${limit}&offset=${offset}`, 'GET', undefined, controller.signal)
        .then(result => {
          if (controller.signal.aborted) return
          if (!result.data.length && offset > 0) setOffset(Math.max(0, offset - limit))
          else setPage(result)
        })
        .catch(e => { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : 'Falha ao carregar denúncias.') })
        .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    }, 0)
    return () => { clearTimeout(task); controller.abort() }
  }, [status, offset, refresh])

  async function act(report: Report, action: 'dismiss' | 'remove_post' | 'suspend') {
    if (actionInFlight.current) return
    if (action === 'suspend' && !window.confirm('Suspender a conta deste autor por tempo indeterminado? A suspensão poderá ser removida em Usuários · Moderação por ID.')) return
    actionInFlight.current = true
    setBusy(true); setError(''); setNotice('')
    try {
      if (action === 'suspend') {
        await api('user-restrictions', 'POST', { userId: report.author_id, level: 'suspended', reason: `Moderação do mural: denúncia ${report.id}, publicação ${report.post_id}.` })
        setNotice('Conta do autor suspensa.')
      } else {
        await api(`social-reports/${report.id}/action`, 'POST', { action })
        setPage(previous => ({ ...previous, data: previous.data.filter(row => action === 'remove_post' ? row.post_id !== report.post_id : row.id !== report.id) }))
        setNotice(action === 'dismiss' ? 'Denúncia descartada. Publicação mantida.' : 'Publicação removida do mural.')
        setLoading(true)
        setRefresh(value => value + 1)
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha na operação. Atualize a lista e tente novamente.')
    } finally { actionInFlight.current = false; setBusy(false) }
  }

  return <section className="mx-auto max-w-5xl space-y-5" aria-busy={loading || busy}>
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div><div className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-800"><Flag size={18} /> Comunidade</div>
        <h1 className="text-2xl font-bold text-slate-950">Moderação do mural</h1>
        <p className="mt-2 text-sm text-slate-600">Revise as denúncias e decida quais publicações permanecem na comunidade.</p></div>
      <button className={button + ' flex items-center gap-2 bg-white'} disabled={loading || busy} onClick={() => { setLoading(true); setRefresh(value => value + 1) }}><RefreshCw size={16} /> Atualizar</button>
    </header>
    <div className="flex flex-wrap gap-2" aria-label="Status das denúncias">
      {(Object.keys(statuses) as ReportStatus[]).map(value => <button key={value} disabled={busy || loading} aria-pressed={status === value}
        className={button + (status === value ? ' border-emerald-700 bg-emerald-700 text-white' : ' bg-white text-slate-700')}
        onClick={() => { setLoading(true); setStatus(value); setOffset(0); setRefresh(n => n + 1) }}>{statuses[value]}</button>)}
    </div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-900">{notice}</p>}
    {loading ? <p role="status" className="p-6 text-slate-600">Carregando denúncias...</p> : page.data.length === 0 && !error ?
      <div className="rounded-2xl border bg-white p-10 text-center text-slate-600">Nenhuma denúncia {status === 'pending' ? 'pendente' : 'neste filtro'}.</div> :
      <div className="space-y-4">{page.data.map(report => <article key={report.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap justify-between gap-2"><h2 className="font-bold text-slate-900">{reasons[report.reason] || report.reason}</h2>
          <span className="text-sm text-slate-500">Denunciada em {date(report.created_at)}</span></div>
        <div className="space-y-2 rounded-xl border-l-4 border-emerald-600 bg-slate-50 p-4">
          <p className="text-sm text-slate-600">{report.author_nickname || report.author_name} · Publicada em {date(report.post_created_at)}</p>
          <h3 className="break-words font-semibold text-slate-950">{report.title}</h3>
          <p className="whitespace-pre-wrap break-words text-slate-700">{report.description || 'Sem descrição.'}</p>
          {!report.is_visible && <p className="text-sm font-semibold text-red-800">Publicação já oculta do mural.</p>}
        </div>
        {report.details && <p className="whitespace-pre-wrap break-words text-sm text-slate-700"><strong>Detalhes da denúncia: </strong>{report.details}</p>}
        <p className="break-all text-xs text-slate-500">Denunciante: {report.reported_by}</p>
        {report.reviewed_at && <p className="text-sm text-slate-600">Revisada em {date(report.reviewed_at)} por {report.reviewed_by}.</p>}
        <div className="flex flex-wrap gap-2">
          {report.status === 'pending' && <>
            <button className={button + ' border-emerald-700 text-emerald-800'} disabled={busy} onClick={() => void act(report, 'dismiss')}>Manter publicação</button>
            <button className={button + ' border-red-700 bg-red-700 text-white'} disabled={busy} onClick={() => void act(report, 'remove_post')}>Remover do mural</button>
          </>}
          <button className={button + ' text-red-800'} disabled={busy} onClick={() => void act(report, 'suspend')}>Bloquear conta do autor</button>
          <Link className={button + ' text-slate-700'} href={`/dashboard/moderacao?userId=${encodeURIComponent(report.author_id)}`}>Histórico do autor</Link>
        </div>
      </article>)}</div>}
    <nav className="flex items-center justify-between gap-3" aria-label="Paginação das denúncias">
      <button className={button} disabled={loading || busy || offset === 0} onClick={() => { setLoading(true); setOffset(Math.max(0, offset - limit)) }}>Anterior</button>
      <span className="text-sm text-slate-600">Página {Math.floor(offset / limit) + 1}</span>
      <button className={button} disabled={loading || busy || !page.has_more} onClick={() => { setLoading(true); setOffset(offset + limit) }}>Próxima</button>
    </nav>
  </section>
}
