'use client'

import { useEffect, useRef, useState } from 'react'
import type { EditionPreview, PublicationHistory } from '@/lib/grocery-editorial'
import { editorialRequest } from '@/lib/grocery-editorial-client'

const button = 'rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50'
export default function GroceryPublicationPanel({ editionId, preview, disabled }: { editionId: string; preview: EditionPreview | null; disabled: boolean }) {
  const path = `/api/admin/grocery-editions/${editionId}/publications`
  const [history, setHistory] = useState<PublicationHistory | null>(null)
  const [selected, setSelected] = useState(() => preview?.packs.filter(p => p.ready_for_review).map(p => p.pack.id) || [])
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const requestId = useRef<string | null>(null)
  useEffect(() => {
    let mounted = true
    editorialRequest<PublicationHistory>(path).then(data => { if (mounted) setHistory(data) })
      .catch(e => { if (mounted) setError(e.message) })
    return () => { mounted = false }
  }, [path])
  async function reload() {
    setBusy(true); setError('')
    try { setHistory(await editorialRequest<PublicationHistory>(path)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Falha ao carregar histórico.') }
    finally { setBusy(false) }
  }
  async function publish() {
    if (!preview || !history || !selected.length) return
    setBusy(true); setError(''); setMessage('')
    requestId.current ||= crypto.randomUUID()
    try {
      setHistory(await editorialRequest<PublicationHistory>(path, 'POST', {
        request_id: requestId.current, expected_revision: preview.edition.revision,
        expected_publication_id: history.current_publication_id, review_digest: preview.review_digest, pack_ids: selected,
      }))
      requestId.current = null
      setMessage('Edição publicada. Os packs estão disponíveis no período e na região informados; a vitrine consulta novas versões a cada 15 segundos enquanto estiver aberta.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao publicar.') }
    finally { setBusy(false) }
  }
  async function change(action: 'withdraw' | 'restore', publicationId: string) {
    if (!history) return
    setBusy(true); setError(''); setMessage('')
    try {
      setHistory(await editorialRequest<PublicationHistory>(path, 'PUT', { action, publication_id: publicationId, expected_publication_id: history.current_publication_id }))
      setMessage(action === 'withdraw' ? 'Publicação retirada da vitrine. Listas já adotadas foram preservadas.' : 'Versão restaurada. Seu conteúdo original foi preservado.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao alterar publicação.') }
    finally { setBusy(false) }
  }
  return <section className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h4 className="font-bold">Publicação e histórico desta edição</h4><button disabled={busy} className={button} onClick={() => void reload()}>Atualizar histórico</button></div>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {message && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{message}</p>}
    {preview ? <>
      <p className="text-sm text-slate-600">Selecione os packs revisados. A publicação fecha os dados desta prévia em uma versão; futuras edições do rascunho não alteram essa versão.</p>
      <fieldset disabled={busy || disabled} className="space-y-2">{preview.packs.map(p => <label key={p.pack.id} className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!p.ready_for_review} checked={selected.includes(p.pack.id)} onChange={e => { requestId.current = null; setSelected(e.target.checked ? [...selected, p.pack.id] : selected.filter(id => id !== p.pack.id)) }} />{p.pack.name} • {p.pack.planning_days || 7} dias{!p.ready_for_review ? ' • com pendências' : ''}</label>)}</fieldset>
      <button disabled={busy || disabled || !history || !selected.length} className={button + ' bg-emerald-700 text-white hover:bg-emerald-800'} onClick={() => void publish()}>{busy ? 'Processando...' : `Publicar ${selected.length} pack(s) revisado(s)`}</button>
    </> : <p className="text-sm text-slate-600">Gere uma prévia atualizada para publicar uma nova versão.</p>}
    {!history && !error && <p className="text-sm text-slate-500">Carregando histórico...</p>}
    {history?.publications.length === 0 && <p className="text-sm text-slate-500">Nenhuma versão publicada.</p>}
    {history?.publications.map(p => <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"><div><p className="text-sm font-semibold">Versão {p.version} • {p.pack_count} pack(s){history.current_publication_id === p.id ? ' • selecionada para a vitrine' : ''}</p><p className="text-xs text-slate-500">Publicada em {new Date(p.published_at).toLocaleString('pt-BR')} • rascunho revisão {p.source_revision} • validade {p.starts_on} a {p.ends_on}</p></div>{history.current_publication_id === p.id ? <button disabled={busy || disabled} className={button + ' text-red-700'} onClick={() => void change('withdraw', p.id)}>Retirar da vitrine</button> : <button disabled={busy || disabled} className={button} onClick={() => void change('restore', p.id)}>Restaurar esta versão</button>}</div>)}
  </section>
}
