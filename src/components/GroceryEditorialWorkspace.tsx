'use client'

import { useEffect, useRef, useState, useId, cloneElement, isValidElement, type ReactElement, type ReactNode, type FormEvent } from 'react'
import Image from 'next/image'
import GroceryPublicationPanel from './GroceryPublicationPanel'
import { Plus, RefreshCw, ExternalLink, Copy, Search } from 'lucide-react'
import type { RetailSnapshot, RetailCard, RetailMarket } from '@/lib/grocery-retail'
import type { GroceryEdition, EditionSnapshot, EditionOperation, EditionQuote, GroceryPack, EditionPreview } from '@/lib/grocery-editorial'
import { packageLabel, usableOffer } from '@/lib/grocery-catalog'
import { PLANNING_PERIODS, type PlanningDays } from '@/lib/grocery-editorial'
import { editorialRequest, EditorialRequestError } from '@/lib/grocery-editorial-client'

const root = '/api/admin/grocery-editions'
const input = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600'
const button = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50'
const primary = button + ' border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
const box = 'space-y-4 rounded-2xl border border-slate-200 bg-white p-5'
const brl = (value: string | number) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const amount = (value: string) => Number(value.trim().replace(',', '.'))
const day = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const plusDays = (date: string, days: number) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + days); return day(d) }
const localTime = (d = new Date()) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
const formatDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR')
function Field({ label, children }: { label: string; children: ReactNode }) {
  const id = useId()
  return <div className="text-sm font-medium text-slate-700"><label htmlFor={id} className="block">{label}</label>{isValidElement(children) ? cloneElement(children as ReactElement<{ id: string }>, { id }) : children}</div>
}
function StoreLink({ url, label }: { url: string | null | undefined; label: string }) {
  if (!url || !/^https?:\/\//i.test(url)) return null
  return <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 underline">{label}<ExternalLink size={12} /></a>
}
function Photo({ url, name }: { url: string | null | undefined; name: string }) {
  return url?.startsWith('https://') ? <Image unoptimized src={url} alt={name} width={80} height={80} className="h-20 w-20 rounded-xl bg-white object-contain" /> : null
}
export type Save = (operation: EditionOperation, payload: Record<string, unknown>) => Promise<boolean>

export default function GroceryEditorialWorkspace({ catalog, onCatalog, onMarkets, renderResearch }: {
  catalog: RetailSnapshot; onCatalog: () => void; onMarkets: () => void
  renderResearch?: (snapshot: EditionSnapshot | null, busy: boolean, save: Save, acceptImported: (snapshot: EditionSnapshot) => void) => ReactNode
}) {
  const [editions, setEditions] = useState<GroceryEdition[]>([])
  const [active, setActive] = useState<EditionSnapshot | null>(null)
  const [step, setStep] = useState<'research' | 'packs' | 'review'>('research')
  const [create, setCreate] = useState<{ source?: GroceryEdition } | null>(null)
  const [editMetadata, setEditMetadata] = useState(false)
  const [packEditor, setPackEditor] = useState<GroceryPack | 'new' | null>(null)
  const [preview, setPreview] = useState<EditionPreview | null>(null)
  const [previewCatalog, setPreviewCatalog] = useState<RetailSnapshot | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [conflict, setConflict] = useState(false)
  const [generation, setGeneration] = useState(0)
  const requestId = useRef(0)

  useEffect(() => {
    let mounted = true
    const timer = setTimeout(() => {
      editorialRequest<GroceryEdition[]>(root).then(data => { if (mounted) setEditions(data) })
        .catch(e => { if (mounted) setError(e.message) }).finally(() => { if (mounted) setLoading(false) })
    }, 0)
    return () => { mounted = false; clearTimeout(timer) }
  }, [])

  function accept(snapshot: EditionSnapshot) {
    setActive(snapshot); setPreview(null)
    setEditions(previous => [snapshot.edition, ...previous.filter(e => e.id !== snapshot.edition.id)]
      .sort((a, b) => b.starts_on.localeCompare(a.starts_on)))
  }
  async function open(id: string) {
    const current = ++requestId.current
    setBusy(true); setError(''); setNotice('')
    try {
      const snapshot = await editorialRequest<EditionSnapshot>(`${root}/${encodeURIComponent(id)}`)
      if (current === requestId.current) {
        accept(snapshot); setConflict(false); setPackEditor(null); setEditMetadata(false); setGeneration(n => n + 1)
      }
    } catch (e) { if (current === requestId.current) setError(e instanceof Error ? e.message : 'Falha ao abrir edição.') }
    finally { if (current === requestId.current) setBusy(false) }
  }
  async function save(operation: EditionOperation, payload: Record<string, unknown>) {
    if (!active || conflict) return false
    setBusy(true); setError(''); setNotice('')
    try {
      accept(await editorialRequest<EditionSnapshot>(`${root}/${active.edition.id}`, 'PUT', {
        expected_revision: active.edition.revision, operation, payload,
      }))
      setNotice('Rascunho salvo nesta edição.'); return true
    } catch (e) {
      if (e instanceof EditorialRequestError && e.status === 409) setConflict(true)
      setError(e instanceof Error ? e.message : 'Falha ao salvar rascunho.'); return false
    } finally { setBusy(false) }
  }
  async function newEdition(payload: Record<string, unknown>) {
    setBusy(true); setError(''); setNotice('')
    try {
      accept(await editorialRequest<EditionSnapshot>(root, 'POST', payload))
      setCreate(null); setPackEditor(null); setPreview(null); setStep('research'); setConflict(false); setEditMetadata(false)
      setNotice(payload.source_edition_id ? 'Edição duplicada. Todas as pesquisas copiadas precisam ser conferidas novamente.' : 'Edição criada. Comece pela pesquisa dos preços.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao criar edição.') }
    finally { setBusy(false) }
  }
  async function review() {
    if (!active) return
    setBusy(true); setError(''); setPreview(null)
    try {
      const result = await editorialRequest<EditionPreview>(`${root}/${active.edition.id}/preview`)
      if (result.edition.revision !== active.edition.revision) {
        setConflict(true); setError('A edição mudou em outra janela. Atualize a edição para revisar os dados atuais.')
      } else { setPreview(result); setPreviewCatalog(catalog) }
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao gerar prévia.') }
    finally { setBusy(false) }
  }
  const locked = busy || conflict
  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-bold">Edição de preços e planejamento</h3><p className="mt-1 max-w-3xl text-sm text-slate-600">Edite os cards, pesquise as ofertas e monte packs para 7, 14 ou 30 dias. O período do pack é independente da validade dos preços. O trabalho desta bancada fica salvo como rascunho privado.</p></div><button disabled={busy || loading} className={primary} onClick={() => setCreate({})}><Plus size={16} />Nova edição</button></header>
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {conflict && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Há alterações em outra janela. Copie os campos que ainda não salvou e use “Atualizar edição” para carregar a versão atual.</p>}
    {create && <EditionForm key={create.source?.id || 'new'} source={create.source} busy={busy} onCancel={() => setCreate(null)} onSave={newEdition} />}
    <div className="flex flex-wrap items-end gap-3">
      <Field label="Edição de trabalho"><select disabled={busy || loading} className={input + ' min-w-64'} value={active?.edition.id || ''} onChange={e => { if (e.target.value) void open(e.target.value) }}><option value="">{loading ? 'Carregando edições...' : 'Selecione uma edição'}</option>{editions.map(e => <option key={e.id} value={e.id}>{e.title} • {formatDate(e.starts_on)} • {e.region}</option>)}</select></Field>
      {active && <><button disabled={busy} className={button} onClick={() => void open(active.edition.id)}><RefreshCw size={16} />Atualizar edição</button><button disabled={locked} className={button} onClick={() => setCreate({ source: active.edition })}><Copy size={16} />Duplicar para outra edição</button><button disabled={locked} className={button} onClick={() => setEditMetadata(!editMetadata)}>Editar dados da edição</button></>}
    </div>
    {!active && !loading && !create && <div className={box}><p className="text-sm text-slate-600">Crie uma edição ou abra uma já existente. Você pode voltar depois e continuar do ponto salvo.</p><div className="flex flex-wrap gap-2"><button className={button} onClick={onCatalog}>Cadastrar produtos e embalagens</button><button className={button} onClick={onMarkets}>Cadastrar supermercados</button></div></div>}
    {!active && renderResearch?.(null, true, save, accept)}
    {active && <>
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-bold text-emerald-950">{active.edition.title}</h4><span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-emerald-800">Rascunho • revisão {active.edition.revision}</span></div><p className="mt-1 text-sm text-emerald-900">{formatDate(active.edition.starts_on)} a {formatDate(active.edition.ends_on)} • {active.edition.region}</p>{active.edition.notes && <p className="mt-2 whitespace-pre-wrap text-sm">{active.edition.notes}</p>}</div>
      {editMetadata && <EditionForm key={`${active.edition.id}:${generation}`} edition={active.edition} busy={locked} onCancel={() => setEditMetadata(false)} onSave={async payload => { if (await save('metadata', payload)) setEditMetadata(false) }} />}
      <nav aria-label="Etapas da edição" className="flex flex-wrap gap-2">{([['research', '1. Pesquisar'], ['packs', '2. Montar packs'], ['review', '3. Revisar e visualizar']] as const).map(([id, label]) => <button key={id} className={`${button} ${step === id ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : ''}`} onClick={() => setStep(id)} aria-pressed={step === id}>{label}</button>)}</nav>
      {step === 'research' && (renderResearch ? renderResearch(active, locked, save, accept) : <ResearchBoard key={`${active.edition.id}:${generation}`} snapshot={active} catalog={catalog} busy={locked} save={save} onCatalog={onCatalog} onMarkets={onMarkets} />)}
      {step === 'packs' && <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">Cada pack reúne produtos e quantidades de um único supermercado. Você decide a composição.</p><button className={primary} disabled={locked || !catalog.markets.length} onClick={() => setPackEditor('new')}><Plus size={16} />Novo pack</button></div>
        {packEditor && <PackForm key={`${active.edition.id}:${generation}:${packEditor === 'new' ? 'new' : packEditor.id}`} pack={packEditor === 'new' ? undefined : packEditor} catalog={catalog} snapshot={active} busy={locked} onCancel={() => setPackEditor(null)} onSave={async payload => { if (await save('pack', payload)) setPackEditor(null) }} />}
        {!active.packs.length && <p className={box + ' text-sm text-slate-500'}>Nenhum pack montado. Comece por uma cesta completa da seleção ou uma categoria.</p>}
        <div className="grid gap-4 lg:grid-cols-2">{active.packs.map(pack => <article key={pack.id} className={box}><div className="flex gap-3"><Photo url={pack.cover_url} name={pack.name} /><div><h4 className="font-bold">{pack.name}</h4><p className="text-sm text-slate-600">{catalog.markets.find(m => m.id === pack.market_id)?.name || 'Mercado indisponível'} • {pack.pack_type === 'category' ? pack.category : 'Cesta completa da seleção'}</p><p className="text-sm">{pack.planning_days || 7} dias • {pack.items.length} produtos • {pack.items.reduce((n, i) => n + i.quantity, 0)} embalagens</p></div></div><p className="text-sm text-slate-600">{pack.description}</p><div className="flex gap-2"><button disabled={locked} className={button} onClick={() => setPackEditor(pack)}>Editar pack</button><button disabled={locked} className={button + ' text-red-700'} onClick={() => { void save('remove_pack', { id: pack.id }).then(ok => { if (ok && packEditor !== 'new' && packEditor?.id === pack.id) setPackEditor(null) }) }}>Remover do rascunho</button></div></article>)}</div>
      </div>}
      {step === 'review' && <div className="space-y-4"><div className={box}><h4 className="font-bold">Prévia editorial da edição</h4><p className="text-sm text-slate-600">Confira os packs e o preço da mesma composição nos mercados pesquisados. Depois de conferir, selecione os packs e publique uma versão fechada no painel abaixo.</p><button disabled={locked} className={primary} onClick={() => void review()}>{busy ? 'Gerando prévia...' : 'Gerar prévia e conferir pendências'}</button></div>{preview && previewCatalog === catalog && <PublicationPreview preview={preview} />}{preview && previewCatalog !== catalog && <p className="text-sm text-amber-800">O catálogo base mudou. Gere novamente a prévia para conferir as informações atuais.</p>}<GroceryPublicationPanel key={`${active.edition.id}:${preview?.review_digest || active.edition.revision}`} editionId={active.edition.id} preview={previewCatalog === catalog ? preview : null} disabled={locked} /></div>}
    </>}
  </div>
}

function EditionForm({ edition, source, busy, onCancel, onSave }: { edition?: GroceryEdition; source?: GroceryEdition; busy: boolean; onCancel: () => void; onSave: (payload: Record<string, unknown>) => Promise<void> }) {
  const start = source ? plusDays(source.ends_on, 1) : edition?.starts_on || day()
  const [form, setForm] = useState({ title: edition?.title || `Compras de ${formatDate(start)}`, starts_on: start,
    ends_on: edition?.ends_on || plusDays(start, 6), region: edition?.region || source?.region || '', notes: edition?.notes || source?.notes || '' })
  return <form className={box} onSubmit={e => { e.preventDefault(); void onSave({ ...form, ...(source ? { source_edition_id: source.id } : {}) }) }}><h4 className="font-bold">{edition ? 'Dados da edição' : source ? `Duplicar “${source.title}”` : 'Nova edição de preços'}</h4>
    {source && <p className="text-sm text-amber-800">Os packs serão copiados. Os preços conservarão a data original e ficarão todos a conferir.</p>}
    <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2"><Field label="Título da edição"><input required maxLength={200} className={input} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></Field><Field label="Região / cidade / CEP pesquisado"><input required maxLength={200} className={input} placeholder="Ex.: Rio de Janeiro • Zona Sul" value={form.region} onChange={e => setForm({ ...form, region: e.target.value })} /></Field><p className="text-xs text-slate-600 md:col-span-2">Estas datas definem a validade da edição de preços. O período de planejamento (7, 14 ou 30 dias) é definido em cada pack.</p><Field label="Início da validade"><input required type="date" className={input} value={form.starts_on} onChange={e => setForm({ ...form, starts_on: e.target.value, ends_on: plusDays(e.target.value || day(), 6) })} /></Field><Field label="Fim da validade"><input required type="date" min={form.starts_on} max={plusDays(form.starts_on || day(), 31)} className={input} value={form.ends_on} onChange={e => setForm({ ...form, ends_on: e.target.value })} /></Field><div className="md:col-span-2"><Field label="Observações da edição"><textarea maxLength={4000} className={input} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></Field></div></fieldset><div className="flex gap-2"><button disabled={busy} type="submit" className={primary}>Salvar edição</button><button disabled={busy} type="button" className={button} onClick={onCancel}>Cancelar</button></div>
  </form>
}

function ResearchBoard({ snapshot, catalog, busy, save, onCatalog, onMarkets }: { snapshot: EditionSnapshot; catalog: RetailSnapshot; busy: boolean; save: Save; onCatalog: () => void; onMarkets: () => void }) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [category, setCategory] = useState('')
  const [selected, setSelected] = useState<{ card: RetailCard; market: RetailMarket } | null>(null)
  const markets = catalog.markets.filter(m => m.active)
  const cards = catalog.cards.filter(c => c.active && c.name.toLowerCase().includes(search.toLowerCase()) && (!category || c.category === category)).filter(card => {
    const quotes = markets.map(m => snapshot.quotes.find(q => q.card_id === card.id && q.market_id === m.id))
    return filter === 'all' || (filter === 'missing' ? quotes.some(q => !q) : quotes.some(q => q && !q.confirmed))
  })
  const quoted = snapshot.quotes.filter(q => q.confirmed).length
  const selectedQuote = selected ? snapshot.quotes.find(q => q.card_id === selected.card.id && q.market_id === selected.market.id) : undefined
  return <div className="space-y-4"><div className="flex flex-wrap items-center gap-3"><span className="text-sm text-slate-600">{quoted} pesquisas confirmadas • {snapshot.quotes.length - quoted} a conferir</span><button className={button} onClick={onCatalog}>Gerenciar produtos</button><button className={button} onClick={onMarkets}>Gerenciar mercados</button></div>
    <div className="flex flex-wrap gap-3"><label className="relative flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input aria-label="Buscar na pesquisa de preços" className={input + ' mt-0 pl-9'} placeholder="Buscar produto" value={search} onChange={e => setSearch(e.target.value)} /></label><select aria-label="Categoria da pesquisa" className={input + ' mt-0 w-auto'} value={category} onChange={e => setCategory(e.target.value)}><option value="">Todas as categorias</option>{[...new Set(catalog.cards.map(c => c.category))].map(c => <option key={c}>{c}</option>)}</select><select aria-label="Pendências da pesquisa" className={input + ' mt-0 w-auto'} value={filter} onChange={e => setFilter(e.target.value)}><option value="all">Todas as pesquisas</option><option value="missing">Sem cotação em algum mercado</option><option value="pending">Preços a conferir</option></select></div>
    {selected && <ResearchForm key={`${selected.card.id}:${selected.market.id}:${selectedQuote?.researched_at || ''}:${selectedQuote?.price || ''}:${selectedQuote?.confirmed}`} card={selected.card} market={selected.market} quote={selectedQuote} busy={busy} onClose={() => setSelected(null)} save={save} />}
    {!markets.length || !catalog.cards.some(c => c.active) ? <p className={box + ' text-sm text-slate-600'}>Cadastre produtos e supermercados ativos para começar a matriz de pesquisa.</p> : <div className="overflow-x-auto rounded-2xl border border-slate-200"><table className="w-full min-w-[640px] text-left text-sm"><caption className="bg-white p-3 text-left text-xs text-slate-600">Clique em uma célula para registrar ou conferir o preço da embalagem. As condições de cada oferta aparecem na revisão.</caption><thead className="bg-slate-50"><tr><th className="p-3">Produto e embalagem</th>{markets.map(m => <th key={m.id} className="p-3"><span className="block">{m.name}</span><StoreLink url={m.website_url} label="Abrir loja" /></th>)}</tr></thead><tbody>{cards.map(card => <tr key={card.id} className="border-t border-slate-200 bg-white"><th className="p-3 font-medium">{card.name}<span className="block text-xs text-slate-500">{packageLabel(card)} • {card.category}</span></th>{markets.map(market => {
      const quote = snapshot.quotes.find(q => q.card_id === card.id && q.market_id === market.id)
      return <td key={market.id} className="p-2"><button disabled={busy} className={`${button} w-full flex-col items-start ${quote?.confirmed ? 'bg-emerald-50 text-emerald-900' : quote ? 'bg-amber-50 text-amber-900' : ''}`} onClick={() => setSelected({ card, market })} aria-label={`Cotar ${card.name} em ${market.name}`}><span>{quote ? brl(quote.price) : 'Registrar preço'}</span><span className="text-xs font-normal">{quote ? `${quote.confirmed ? 'Conferido' : 'A conferir'} • ${new Date(quote.researched_at).toLocaleDateString('pt-BR')}` : 'Sem cotação'}</span></button></td>
    })}</tr>)}</tbody></table>{!cards.length && <p className="bg-white p-5 text-sm text-slate-500">Nenhum produto corresponde aos filtros.</p>}</div>}
  </div>
}

export function ResearchForm({ card, market, quote, busy, save, onClose }: { card: RetailCard; market: RetailMarket; quote?: EditionQuote; busy: boolean; save: Save; onClose: () => void }) {
  const [form, setForm] = useState(() => ({ price: quote ? String(quote.price) : '', product_store_url: quote?.product_store_url || '', researched_at: localTime(quote ? new Date(quote.researched_at) : new Date()), confirmed: quote?.confirmed || false, conditions: quote?.conditions || '', minimum_quantity: quote?.minimum_quantity || 1, membership_required: quote?.membership_required || false }))
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (await save('quote', { ...form, card_id: card.id, market_id: market.id, price: amount(form.price), product_store_url: form.product_store_url || null, researched_at: new Date(form.researched_at).toISOString() })) onClose()
  }
  return <form onSubmit={e => void submit(e)} className={box + ' border-emerald-200'}><div className="flex flex-wrap justify-between gap-2"><h4 className="font-bold">{card.name} • {packageLabel(card)} • {market.name}</h4><StoreLink url={market.website_url} label="Pesquisar na loja" /></div><fieldset disabled={busy} className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"><Field label="Preço desta embalagem (R$)"><input required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" className={input} value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} /></Field><Field label="URL de compra do produto neste supermercado"><input required={form.confirmed} type="url" className={input} value={form.product_store_url} onChange={e => setForm({ ...form, product_store_url: e.target.value })} /></Field><Field label="Data e hora da pesquisa"><input required type="datetime-local" max={localTime()} className={input} value={form.researched_at} onChange={e => setForm({ ...form, researched_at: e.target.value })} /></Field><Field label="Quantidade mínima de embalagens"><input required type="number" min={1} max={999} step={1} className={input} value={form.minimum_quantity} onChange={e => setForm({ ...form, minimum_quantity: Number(e.target.value) })} /></Field><div className="md:col-span-2"><Field label="Condições da oferta"><input maxLength={2000} className={input} placeholder="Ex.: loja/filial, promoção válida até sexta, desconto no aplicativo" value={form.conditions} onChange={e => setForm({ ...form, conditions: e.target.value })} /></Field></div><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.membership_required} onChange={e => setForm({ ...form, membership_required: e.target.checked })} />Exige clube / cadastro</label><label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.confirmed} onChange={e => setForm({ ...form, confirmed: e.target.checked })} />Conferi este preço para esta edição</label></fieldset>
    <div className="flex flex-wrap gap-2"><button disabled={busy} className={primary} type="submit">Salvar pesquisa</button><button disabled={busy} className={button} type="button" onClick={() => setForm({ ...form, researched_at: localTime() })}>Pesquisado agora</button><button disabled={busy} className={button} type="button" onClick={onClose}>Fechar</button>{quote && <button disabled={busy} className={button + ' text-red-700'} type="button" onClick={() => { void save('remove_quote', { card_id: card.id, market_id: market.id }).then(ok => { if (ok) onClose() }) }}>Retirar oferta desta edição</button>}</div>
  </form>
}

function PackForm({ pack, catalog, snapshot, busy, onCancel, onSave }: { pack?: GroceryPack; catalog: RetailSnapshot; snapshot: EditionSnapshot; busy: boolean; onCancel: () => void; onSave: (payload: Record<string, unknown>) => Promise<void> }) {
  const [form, setForm] = useState({ name: pack?.name || '', description: pack?.description || '', cover_url: pack?.cover_url || '', market_id: pack?.market_id || '', pack_type: pack?.pack_type || 'complete', category: pack?.category || '', planning_days: pack?.planning_days || 7 })
  const [quantities, setQuantities] = useState<Record<string, number>>(() => Object.fromEntries(pack?.items.map(i => [i.card_id, i.quantity]) || []))
  const [search, setSearch] = useState('')
  const chosen = Object.entries(quantities).filter(([, q]) => q > 0)
  const selectedTotal = chosen.reduce((total, [id, qty]) => {
    const quote = snapshot.quotes.find(q => q.card_id === id && q.market_id === form.market_id)
    return total + (quote && usableOffer(quote) && qty >= quote.minimum_quantity ? Number(quote.price) * qty : 0)
  }, 0)
  const pending = chosen.filter(([id, qty]) => !snapshot.quotes.some(q => q.card_id === id && q.market_id === form.market_id && usableOffer(q) && qty >= q.minimum_quantity)).length
  const cards = catalog.cards.filter(c => c.active || quantities[c.id] > 0).filter(c => c.name.toLowerCase().includes(search.toLowerCase()) && (form.pack_type !== 'category' || c.category === form.category || quantities[c.id] > 0))
  return <form className={box + ' border-emerald-200'} onSubmit={e => { e.preventDefault(); void onSave({ ...form, ...(pack ? { id: pack.id } : {}), cover_url: form.cover_url || null, category: form.pack_type === 'category' ? form.category : null, items: chosen.map(([card_id, quantity]) => ({ card_id, quantity })) }) }}>
    <h4 className="font-bold">{pack ? 'Editar pack' : 'Novo pack artesanal'}</h4><fieldset disabled={busy} className="grid gap-4 md:grid-cols-2"><Field label="Nome do pack"><input required maxLength={200} className={input} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field><Field label="Único supermercado deste pack"><select required className={input} value={form.market_id} onChange={e => setForm({ ...form, market_id: e.target.value })}><option value="">Escolha o mercado</option>{catalog.markets.filter(m => m.active || m.id === form.market_id).map(m => <option key={m.id} value={m.id}>{m.name}{!m.active ? ' (inativo)' : ''}</option>)}</select></Field><Field label="Período de planejamento"><select className={input} value={form.planning_days} onChange={e => setForm({ ...form, planning_days: Number(e.target.value) as PlanningDays })}>{PLANNING_PERIODS.map(days => <option key={days} value={days}>{days} dias</option>)}</select></Field><Field label="Tipo de seleção"><select className={input} value={form.pack_type} onChange={e => setForm({ ...form, pack_type: e.target.value as 'complete' | 'category' })}><option value="complete">Cesta completa da seleção</option><option value="category">Seleção de uma categoria</option></select></Field>{form.pack_type === 'category' && <Field label="Categoria do pack"><select required className={input} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}><option value="">Escolha a categoria</option>{[...new Set(catalog.cards.map(c => c.category))].map(c => <option key={c}>{c}</option>)}</select></Field>}<Field label="URL HTTPS da capa (opcional)"><input type="url" pattern="https://.*" className={input} value={form.cover_url} onChange={e => setForm({ ...form, cover_url: e.target.value })} /></Field><Photo url={form.cover_url} name={form.name || 'Prévia da capa'} /><div className="md:col-span-2"><Field label="Descrição para o paciente"><textarea maxLength={4000} className={input} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></Field></div></fieldset>
    <p className="text-sm text-slate-600">Defina as embalagens necessárias para {form.planning_days} dias, considerando o número de pessoas. Alterar o período mantém as quantidades para revisão; não multiplica a composição automaticamente. Para compras de 30 dias, considere reposições de alimentos perecíveis. A comparação mantém o mesmo produto, tamanho de embalagem e quantidade em todos os mercados. Uma embalagem de 5 kg não substitui automaticamente a de 1 kg por ter menor preço por kg. Você pode salvar o rascunho com pendências.</p>
    <input aria-label="Buscar produtos para o pack" className={input} placeholder="Buscar na composição" value={search} onChange={e => setSearch(e.target.value)} />
    <fieldset disabled={busy} className="grid max-h-96 gap-3 overflow-y-auto md:grid-cols-2">{cards.map(card => {
      const quote = snapshot.quotes.find(q => q.card_id === card.id && q.market_id === form.market_id)
      return <label key={card.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-sm"><span>{card.name}{!card.active ? ' (inativo)' : ''}<span className="block text-xs text-slate-500">{packageLabel(card)} • {quote ? `${brl(quote.price)} • ${quote.confirmed ? 'conferido' : 'a conferir'}` : 'sem pesquisa neste mercado'}</span></span><input aria-label={`Embalagens de ${card.name}`} type="number" min={0} max={999} step={1} value={quantities[card.id] || 0} onChange={e => setQuantities({ ...quantities, [card.id]: Math.max(0, Math.min(999, Math.floor(Number(e.target.value)))) })} className={input + ' mt-0 w-24 shrink-0'} /></label>
    })}</fieldset>
    <p className="text-sm font-semibold">{chosen.length} produtos • {pending ? 'Subtotal conferido' : 'Total conferido'}: {brl(selectedTotal)}{pending > 0 ? ` • ${pending} produto(s) pendente(s)` : ''}</p><div className="flex gap-2"><button disabled={busy} className={primary} type="submit">Salvar pack no rascunho</button><button disabled={busy} className={button} type="button" onClick={onCancel}>Cancelar</button></div>
  </form>
}

function PublicationPreview({ preview }: { preview: EditionPreview }) {
  return <div className="space-y-4"><div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"><b>Prévia do rascunho</b><p className="mt-1">{preview.ready_for_review ? 'Os packs estão com a composição e a pesquisa conferidas para revisão editorial.' : 'Existem pendências antes de concluir a revisão.'} Use o painel de publicação após conferir os packs selecionados.</p></div>
    {!preview.packs.length && <p className={box}>Monte pelo menos um pack para visualizar a edição.</p>}
    {preview.packs.map(result => <article key={result.pack.id} className={box}>
      <div className="flex flex-wrap gap-4"><Photo url={result.pack.cover_url} name={result.pack.name} /><div className="flex-1"><h4 className="text-lg font-bold">{result.pack.name}</h4><p className="text-sm font-semibold">Planejamento para {result.pack.planning_days || 7} dias</p><p className="text-sm font-semibold text-emerald-800">{result.market?.name || 'Mercado indisponível'} • {result.pack.pack_type === 'category' ? result.pack.category : 'Cesta completa da seleção'}</p><p className="mt-1 text-sm text-slate-600">{preview.edition.region} • {formatDate(preview.edition.starts_on)} a {formatDate(preview.edition.ends_on)}</p><p className="mt-2 whitespace-pre-wrap text-sm">{result.pack.description}</p></div><div><p className="text-xs text-slate-500">{result.ready_for_review ? 'Total do pack' : 'Subtotal conferido'}</p><p className="text-2xl font-bold text-emerald-900">{brl(result.total_brl)}</p><StoreLink url={result.market?.website_url} label="Abrir loja" /></div></div>
      {result.issues.length > 0 && <ul className="list-disc space-y-1 rounded-xl bg-amber-50 p-4 pl-8 text-sm text-amber-900">{result.issues.map((issue, index) => <li key={index}>{issue}</li>)}</ul>}
      <div className="divide-y divide-slate-100">{result.items.map(item => <div key={item.card_id} className="flex flex-wrap items-start justify-between gap-3 py-3"><div><p className="text-sm font-semibold">{item.quantity} × {item.product?.name || 'Produto indisponível'} • {item.product ? packageLabel(item.product) : ''}</p>{item.quote && <><p className="text-xs text-slate-500">Pesquisa: {new Date(item.quote.researched_at).toLocaleString('pt-BR')} • {item.quote.confirmed ? 'Conferida' : 'A conferir'}</p><p className="text-xs text-slate-600">{[item.quote.conditions, item.quote.membership_required ? 'Exige clube/cadastro' : '', item.quote.minimum_quantity > 1 ? `Mínimo de ${item.quote.minimum_quantity} embalagens` : ''].filter(Boolean).join(' • ')}</p><StoreLink url={item.quote.product_store_url} label="Ver fonte pesquisada" /></>}</div><span className="text-sm font-semibold">{item.subtotal_brl === null ? 'Pendente' : brl(item.subtotal_brl)}</span></div>)}</div>
      <h5 className="font-bold">A mesma composição nos mercados pesquisados</h5>
      {!result.comparison_complete && <p className="text-sm text-amber-800">Comparação incompleta: são necessárias cotações conferidas da composição inteira no mercado do pack e em pelo menos um concorrente.</p>}
      <div className="space-y-2">{result.comparison.map(row => <div key={row.market.id} className={`rounded-xl border p-3 text-sm ${row.is_best_deal ? 'border-emerald-200 bg-emerald-50' : 'border-slate-200'}`}><p><b>{row.market.name}</b> • {brl(row.total_brl)}{row.missing_items_count ? ` • subtotal, ${row.missing_items_count} produto(s) pendente(s)` : ' • composição completa'}{row.is_best_deal ? ' • menor total pesquisado' : ''}</p>{row.conditions.map(condition => <p key={condition.card_id} className="mt-1 text-xs text-slate-600">{result.items.find(i => i.card_id === condition.card_id)?.product?.name}: {[condition.conditions, condition.membership_required ? 'exige clube/cadastro' : '', condition.minimum_quantity > 1 ? `mínimo ${condition.minimum_quantity} embalagens` : ''].filter(Boolean).join(' • ')}</p>)}</div>)}</div>
      {result.comparison_complete && Number(result.savings_vs_highest_brl) > 0 && <p className="text-sm font-semibold text-emerald-900">Este pack custa {brl(result.savings_vs_highest_brl!)} a menos que a composição completa mais cara pesquisada.</p>}
      <p className="text-xs text-slate-500">Comparação da mesma embalagem e quantidade, considerando as condições informadas. Frete não incluído. Conteúdo energético das embalagens: {Number(result.total_planned_kcal).toLocaleString('pt-BR')} kcal; não representa consumo planejado para o período.</p>
    </article>)}
  </div>
}
