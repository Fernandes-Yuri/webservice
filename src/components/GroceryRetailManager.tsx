'use client'

import { useEffect, useRef, useState, useId, cloneElement, isValidElement, type ReactElement, type FormEvent, type ReactNode } from 'react'
import Image from 'next/image'
import { ExternalLink, Plus, RefreshCw, Search } from 'lucide-react'
import GroceryPriceManager, { type IngredientCatalogView } from './GroceryPriceManager'
import GroceryTransferPanel from './GroceryTransferPanel'
import GroceryNutritionAssistant from './GroceryNutritionAssistant'
import { referenceIsStale, referenceWasEdited } from '@/lib/grocery-nutrition-reference'
import { buildCatalog, packageLabel, type CatalogEntry } from '@/lib/grocery-catalog'
import type { GroceryIngredient } from '@/lib/gateway'
import type { NutritionFact, RetailCard, RetailMarket, RetailMutation, RetailSnapshot, RetailQuoteInput } from '@/lib/grocery-retail'

const money = (value: number | string) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const number = (value: string) => Number(value.trim().replace(',', '.'))
const inputClass = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600'
const buttonClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50'
const primaryClass = buttonClass + ' border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
const defaultClinicalTags = ['isDiabetesSafe', 'isHypertensionSafe']
function webUrl(url: string) { try { return ['http:', 'https:'].includes(new URL(url).protocol) } catch { return false } }
function Photo({ url, name, size = 72 }: { url: string; name: string; size?: number }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  return failedUrl !== url && webUrl(url) && url.startsWith('https://') ? <Image unoptimized src={url} onError={() => setFailedUrl(url)} alt={name} width={size} height={size} className="rounded-xl border border-slate-100 bg-white object-contain" style={{ width: size, height: size }} /> : <div className="flex items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-500" style={{ width: size, height: size }}>Sem imagem</div>
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  const id = useId()
  return <div className="text-sm font-medium text-slate-700"><label htmlFor={id} className="block">{label}</label>{isValidElement(children) ? cloneElement(children as ReactElement<{ id: string }>, { id }) : children}</div>
}
function Link({ url, children }: { url: string; children: ReactNode }) {
  return webUrl(url) ? <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-800 underline">{children}<ExternalLink size={13} /></a> : null
}
async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const session = sessionStorage.getItem('braga_admin_token')
  const response = await fetch(path, { method, cache: 'no-store', headers: {
    Authorization: session ? `Bearer ${session}` : '', ...(body ? { 'Content-Type': 'application/json' } : {}),
  }, body: body ? JSON.stringify(body) : undefined })
  const result = await response.json()
  if (!response.ok || !result.success) throw new Error(result.message || 'Não foi possível concluir a operação.')
  return result.data as T
}

export default function GroceryRetailManager() {
  const [tab, setTab] = useState<'ingredients' | 'markets'>('ingredients')
  const [snapshot, setSnapshot] = useState<RetailSnapshot>({ cards: [], markets: [], ingredients: [] })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [marketEditor, setMarketEditor] = useState<RetailMarket | 'new' | null>(null)
  const [catalogRefresh, setCatalogRefresh] = useState(0)
  const [includeInactive, setIncludeInactive] = useState(false)
  async function reload(inactive = includeInactive) {
    setLoading(true)
    try {
      const query = inactive ? '?include_inactive=true' : ''
      setSnapshot(await request<RetailSnapshot>(`/api/admin/grocery-retail${query}`))
      setError('')
    }
    catch (e) { setError(e instanceof Error ? e.message : 'Falha ao carregar catálogo.') }
    finally { setLoading(false) }
  }
  useEffect(() => { const timer = setTimeout(() => { void reload(includeInactive) }, 0); return () => clearTimeout(timer) }, [includeInactive])
  async function save(mutation: RetailMutation) {
    setBusy(true); setError(''); setNotice('')
    try {
      await request('/api/admin/grocery-retail', 'PUT', mutation)
      await reload(); setNotice('Alimento salvo. Nome, categoria, embalagem e referência foram atualizados juntos.')
      return true
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao salvar.'); return false }
    finally { setBusy(false) }
  }
  return <section className="space-y-5 text-slate-900">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold">Central da lista de compras</h2><p className="mt-1 text-sm text-slate-600">Alimentos e embalagens para estimar o orçamento da rotina alimentar.</p></div>
      <button className={buttonClass} disabled={loading || busy} onClick={() => { void reload(); setCatalogRefresh(n => n + 1) }}><RefreshCw size={16} />Atualizar</button></header>
    <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">Estimativa orçamentária: o app não vende produtos nem garante ofertas ou disponibilidade. Valores e lojas são referências de pesquisa e podem variar por região e data.</p>
    <nav aria-label="Gestão da lista de compras" className="flex flex-wrap gap-2">{([['ingredients', 'Alimentos e referências'], ['markets', 'Supermercados']] as const).map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`${buttonClass} ${tab === key ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'bg-white'}`} aria-pressed={tab === key}>{label}</button>)}</nav>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    <div hidden={tab !== 'ingredients'}><GroceryPriceManager key={`${catalogRefresh}:${includeInactive ? 'all' : 'active'}`} includeInactiveDefault={includeInactive} onSaved={async () => { await reload(); setNotice('Alimento atualizado.'); setCatalogRefresh(n => n + 1) }} onDeleted={async () => { await reload(); setNotice('Alimento excluído da base.'); setCatalogRefresh(n => n + 1) }} renderCatalog={view => <UnifiedCatalog view={view} catalog={snapshot} busy={busy || loading} saveProduct={save} includeInactive={includeInactive} onToggleInactive={async (active) => { setIncludeInactive(active) }} onTransferred={async () => { await reload() }} />} /></div>
    {tab === 'markets' && <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">Cadastre mercados para identificar a fonte dos preços observados.</p><button disabled={busy || loading} className={primaryClass} onClick={() => setMarketEditor('new')}><Plus size={16} />Novo supermercado</button></div>
      {marketEditor && <MarketForm key={marketEditor === 'new' ? 'new' : marketEditor.id} market={marketEditor === 'new' ? undefined : marketEditor} busy={busy} onClose={() => setMarketEditor(null)} onSave={async payload => { if (await save({ kind: 'market', payload })) setMarketEditor(null) }} />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{snapshot.markets.map(market => <article key={market.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center gap-3"><Photo url={market.logo_url} name={market.name} /><div><h3 className="font-bold">{market.name}</h3><p className="text-sm text-slate-500">{market.active ? 'Ativo' : 'Inativo'}</p></div></div><Link url={market.website_url}>Abrir loja</Link><button className={buttonClass + ' w-full'} disabled={busy} onClick={() => setMarketEditor(market)}>Editar supermercado</button></article>)}</div>
    </div>}
  </section>
}

type ProductSelection = { ingredientSlug: string | null; cardId: string | null; creating?: boolean }
function UnifiedCatalog({ view, catalog, busy, saveProduct, onTransferred, includeInactive, onToggleInactive }: {
  view: IngredientCatalogView; catalog: RetailSnapshot; busy: boolean
  saveProduct: (mutation: RetailMutation) => Promise<boolean>; onTransferred: () => Promise<void>
  includeInactive: boolean; onToggleInactive: (inactive: boolean) => Promise<void>
}) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('active')
  const [category, setCategory] = useState('')
  const [selection, setSelection] = useState<ProductSelection | null>(null)
  const editorRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (selection) { editorRef.current?.focus({ preventScroll: true }); editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  }, [selection])
  const entries = buildCatalog(view.items, catalog.cards)
  const visible = entries.filter(entry => (!search || `${entry.name} ${entry.cards.map(c => c.name).join(' ')}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))) &&
    (!category || entry.category === category) && (status === 'all' || (status === 'active' ? entry.active || entry.cards.some(c => c.active) : status === 'incomplete' ? !entry.cards.length : !entry.active && !entry.cards.some(c => c.active))))
  const selectedCard = catalog.cards.find(c => c.id === selection?.cardId)
  const foodSlug = selectedCard?.linked_ingredient_slug || selection?.ingredientSlug
  const selectedIngredient = view.items.find(i => i.slug === foodSlug) || null
  const linkedCards = foodSlug ? catalog.cards.filter(c => c.linked_ingredient_slug === foodSlug) : selectedCard ? [selectedCard] : []
  function openEntry(entry: CatalogEntry) {
    setSelection({ ingredientSlug: entry.ingredient?.slug || null, cardId: (entry.cards.find(c => c.active) || entry.cards[0])?.id || null })
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">Alimentos e preços de referência</h3><p className="text-sm text-slate-600">{visible.length === entries.length ? `${entries.length} alimentos` : `${visible.length} de ${entries.length} alimentos`} • {visible.filter(e => !e.cards.length).length} aguardando embalagem</p></div><button className={primaryClass} disabled={busy || view.loading} onClick={() => setSelection({ ingredientSlug: null, cardId: null, creating: true })}><Plus size={16} />Novo alimento</button></div>
    <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <label className="relative min-w-48 flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input aria-label="Buscar alimento" placeholder="Buscar alimento" className={inputClass + ' mt-0 pl-10'} value={search} onChange={e => setSearch(e.target.value)} /></label>
      <select aria-label="Categoria" className={inputClass + ' mt-0 sm:w-auto'} value={category} onChange={e => setCategory(e.target.value)}><option value="">Todas as categorias</option>{[...new Set(entries.map(e => e.category))].sort().map(c => <option key={c}>{c}</option>)}</select>
      <select aria-label="Situação do cadastro" className={inputClass + ' mt-0 sm:w-auto'} value={status} onChange={e => {
        const nextStatus = e.target.value
        setStatus(nextStatus)
        if (nextStatus === 'all' || nextStatus === 'inactive') {
          if (!includeInactive) void onToggleInactive(true)
        } else {
          if (includeInactive) void onToggleInactive(false)
        }
      }}><option value="active">Ativos</option><option value="all">Todos</option><option value="incomplete">Completar cadastro</option><option value="inactive">Inativos</option></select>
    </div>
    <GroceryTransferPanel catalog={catalog} disabled={busy || view.loading} onApplied={async () => { setSelection(null); await onTransferred() }} />
    {view.loading && <p role="status">Carregando alimentos...</p>}
    {view.error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{view.error}<button className={buttonClass + ' ml-2'} onClick={() => view.actions.reload()}>Tentar novamente</button></div>}
    {selection && <section ref={editorRef} tabIndex={-1} className="scroll-mt-6 space-y-5 rounded-2xl border border-emerald-200 bg-white p-5" aria-label="Edição do alimento">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">{selectedCard?.name || selectedIngredient?.name || 'Novo alimento'}</h3><p className="text-sm text-slate-600">Informe os dados do alimento uma vez. O mercado identifica a fonte do preço.</p></div><button disabled={busy} className={buttonClass} onClick={() => setSelection(null)}>Fechar edição</button></header>
      {linkedCards.length > 0 && <div className="flex flex-wrap gap-2">{linkedCards.map(card => <button key={card.id} className={buttonClass} aria-pressed={selectedCard?.id === card.id} disabled={busy} onClick={() => setSelection({ ingredientSlug: selection.ingredientSlug, cardId: card.id })}>{card.name} • {packageLabel(card)}{!card.active ? ' (inativo)' : ''}</button>)}{selectedIngredient && <button className={buttonClass} onClick={() => setSelection({ ingredientSlug: selectedIngredient.slug, cardId: null, creating: true })}>Adicionar outra embalagem</button>}</div>}
      <section className="rounded-xl border border-slate-200 p-4"><h4 className="font-bold">Cadastro do alimento</h4><div className="mt-4"><CardForm key={selectedCard ? `${selectedCard.id}:${JSON.stringify(selectedCard.markets)}` : `new:${selection.ingredientSlug || ''}`} card={selectedCard} ingredient={selectedIngredient} markets={catalog.markets.filter(m => m.active)} busy={busy} onSave={async (payload, reference) => {
        const mutation: RetailMutation = { kind: 'food', payload: { card: payload, ...(reference ? { reference } : {}) } }
        if (await saveProduct(mutation)) { setSelection(null); view.actions.reload() }
      }} /></div></section>

      {selectedCard && <MarketQuotes key={`${selectedCard.id}:${JSON.stringify(selectedCard.markets)}`} card={selectedCard} markets={catalog.markets.filter(m => m.active)} busy={busy} onSave={saveProduct} />}
      {selectedCard && <p className="text-xs text-slate-500">Listas e históricos existentes são preservados. O app consulta o catálogo atualizado.</p>}
    </section>}
    {!view.loading && !view.error && !visible.length && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">Nenhum item corresponde aos filtros.</p>}
    {!view.error && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{visible.map(entry => <UnifiedCard key={entry.key} entry={entry} busy={busy} onEdit={() => openEntry(entry)} onDelete={entry.ingredient && !entry.cards.length ? () => view.actions.remove(entry.ingredient!) : undefined} />)}</div>}
  </div>
}

function UnifiedCard({ entry, busy, onEdit, onDelete }: { entry: CatalogEntry; busy: boolean; onEdit: () => void; onDelete?: () => void }) {
  const card = entry.cards.find(c => c.active) || entry.cards[0]
  const reference = card?.markets[0]
  return <article className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <button disabled={busy} className="flex gap-3 text-left disabled:opacity-50" onClick={onEdit} aria-label={`Editar ${entry.name}`}><Photo url={card?.image_url || ''} name={entry.name} /><span><span className="block font-bold">{entry.name}</span><span className="block text-sm text-slate-500">{entry.category}</span><span className="block text-sm font-semibold">{card ? `Embalagem de ${packageLabel(card)}` : 'Definir embalagem'}</span></span></button>
    <p className="text-xs">{entry.active ? 'Disponível no catálogo' : 'Alimento inativo'}{card ? ` • ${Number(card.kcal_per_package).toLocaleString('pt-BR')} kcal / embalagem` : ' • Completar dados'}</p>
    {card && <div className="rounded-xl bg-slate-50 p-3 text-xs"><p className="font-semibold">Referência: {money(card.price_avg)}</p><p>{reference ? `Fonte: ${reference.market_name} • ${new Date(reference.last_updated).toLocaleDateString('pt-BR')}` : 'Estimativa cadastrada; sem pesquisa de mercado.'}</p></div>}
    <button className={buttonClass + ' mt-auto w-full'} disabled={busy} onClick={onEdit}>{card ? 'Editar produto e referência' : 'Completar cadastro'}</button>
    {onDelete && <button className={buttonClass + ' w-full text-red-700'} disabled={busy} onClick={onDelete} aria-label={'Excluir alimento ' + entry.name}>Excluir alimento</button>}
  </article>
}

type CardDraft = Omit<RetailCard, 'markets' | 'package_net_value' | 'kcal_per_package' | 'carbs_g' | 'protein_g' | 'fat_g' | 'fiber_g' | 'price_avg'> & {
  package_net_value: string; kcal_per_package: string; carbs_g: string; protein_g: string; fat_g: string; fiber_g: string; price_avg: string
}
function defaultFacts(): NutritionFact[] { return [
  { key: 'calories', label: 'Calorias', unit: 'kcal', value: '' },
  { key: 'carbohydrates', label: 'Carboidratos', unit: 'g', value: 0 },
  { key: 'protein', label: 'Proteínas', unit: 'g', value: 0 },
  { key: 'fat', label: 'Gorduras', unit: 'g', value: 0 },
  { key: 'fiber', label: 'Fibras alimentares', unit: 'g', value: 0 },
] }
function CardForm({ card, ingredient, markets, busy, onSave }: { card?: RetailCard; ingredient?: GroceryIngredient | null; markets: RetailMarket[]; busy: boolean; onSave: (payload: Record<string, unknown>, reference?: Omit<RetailQuoteInput, 'card_id' | 'price'>) => Promise<void> }) {
  const [form, setForm] = useState<CardDraft>(() => card ? { ...card, package_net_value: String(card.package_net_value), kcal_per_package: String(card.kcal_per_package), carbs_g: String(card.carbs_g), protein_g: String(card.protein_g), fat_g: String(card.fat_g), fiber_g: card.fiber_g == null ? '' : String(card.fiber_g), price_avg: String(card.price_avg), image_credit: card.image_credit || '', image_credit_url: card.image_credit_url || '' } : {
      id: `produto-${crypto.randomUUID()}`, name: ingredient?.name || '', category: ingredient?.group || '', image_url: '', image_credit: '', image_credit_url: '', package_display: '', package_net_value: ingredient ? (ingredient.unit === 'un' ? '1' : '1000') : '', package_unit: ingredient?.unit === 'L' ? 'ml' : ingredient?.unit === 'un' ? 'un' : 'g', kcal_per_package: '', carbs_g: '0', protein_g: '0', fat_g: '0', fiber_g: '', nutrition_facts: defaultFacts(), price_avg: '', linked_ingredient_slug: ingredient?.slug || null, clinical_tags: defaultClinicalTags, active: true,
  })
  const numericFields = ['package_net_value', 'kcal_per_package', 'carbs_g', 'protein_g', 'fat_g'] as const
  const [facts, setFacts] = useState<NutritionFact[]>(() => card?.nutrition_facts?.length ? card.nutrition_facts : card ? [
    { key: 'calories', label: 'Calorias', unit: 'kcal', value: card.kcal_per_package },
    { key: 'carbohydrates', label: 'Carboidratos', unit: 'g', value: card.carbs_g },
    { key: 'protein', label: 'Proteínas', unit: 'g', value: card.protein_g },
    { key: 'fat', label: 'Gorduras', unit: 'g', value: card.fat_g },
    ...(card.fiber_g == null ? [] : [{ key: 'fiber', label: 'Fibras alimentares', unit: 'g', value: card.fiber_g }]),
  ] : defaultFacts())
  const latest = card?.markets[0]
  const [marketId, setMarketId] = useState(latest?.market_id || '')
  const [productSku, setProductSku] = useState(latest?.product_sku || '')
  const [researchDate, setResearchDate] = useState(latest?.last_updated.slice(0,10) || new Date().toISOString().slice(0,10))
  const referenced = facts.find(fact => fact.reference)?.reference
  const staleReference = referenceIsStale(facts, form.name, number(form.package_net_value), form.package_unit)
  const editedReference = facts.some(referenceWasEdited)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (staleReference) return
    const payload: Record<string, unknown> = { ...form }
    payload.image_credit = form.image_credit?.trim() || null
    payload.image_credit_url = form.image_credit_url?.trim() || null
    payload.clinical_tags = defaultClinicalTags
    payload.fiber_g = form.fiber_g.trim() ? number(form.fiber_g) : null
    // The amount and unit below define package size; keep the legacy display
    // field derived so it cannot disagree with them.
    payload.package_display = `${number(form.package_net_value)} ${form.package_unit}`
    if (ingredient) {
      payload.name = form.name
      payload.linked_ingredient_slug = ingredient.slug
    }
    // Estimativa usada quando ainda não existe pesquisa por mercado.
    payload.price_avg = number(form.price_avg)
    delete payload.markets
    numericFields.forEach(key => { payload[key] = number(form[key]) })
    const savedFacts = facts.map(fact => ({ ...fact, value: number(String(fact.value)) }))
    payload.nutrition_facts = savedFacts
    payload.kcal_per_package = Number(savedFacts.find(f => f.key === 'calories')?.value || 0)
    payload.carbs_g = Number(savedFacts.find(f => f.key === 'carbohydrates')?.value || 0)
    payload.protein_g = Number(savedFacts.find(f => f.key === 'protein')?.value || 0)
    payload.fat_g = Number(savedFacts.find(f => f.key === 'fat')?.value || 0)
    payload.fiber_g = savedFacts.find(f => f.key === 'fiber')?.value ?? null
    if (!form.package_display.trim() || /^[0-9.,]+$/.test(form.package_display.trim())) payload.package_display = `Embalagem de ${packageLabel({ package_net_value: payload.package_net_value as number, package_unit: form.package_unit })}`
    const previousQuote = card?.markets.find(q => q.market_id === marketId)
    const reference = marketId ? { market_id: marketId, last_updated: new Date(researchDate + 'T00:00:00Z').toISOString(), product_sku: productSku.trim() || null, product_store_url: previousQuote?.product_store_url || null, in_stock: previousQuote?.in_stock ?? true } : undefined
    await onSave(payload, reference)
  }
  return <form onSubmit={e => void submit(e)} className="space-y-4">
    <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2">
      <Field label="Nome do alimento"><input required maxLength={200} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputClass} placeholder="Manteiga sem sal" /></Field>

      <Field label="Preço de referência da embalagem (R$)"><input required type="number" min="0.01" step="0.01" value={form.price_avg} onChange={e => setForm({ ...form, price_avg: e.target.value })} className={inputClass} /></Field>
      <Field label="Mercado de referência (opcional)"><select required={!!latest} className={inputClass} value={marketId} onChange={e => { const quote = card?.markets.find(q => q.market_id === e.target.value); setMarketId(e.target.value); setProductSku(quote?.product_sku || ''); setResearchDate(quote?.last_updated.slice(0,10) || new Date().toISOString().slice(0,10)) }}><option value="">Estimativa sem pesquisa de mercado</option>{markets.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
      {marketId && <Field label="Data do preço observado"><input required type="date" className={inputClass} max={new Date().toISOString().slice(0,10)} value={researchDate} onChange={e => setResearchDate(e.target.value)} /></Field>}
      {marketId && <Field label="SKU do produto no mercado"><input maxLength={200} className={inputClass} value={productSku} onChange={e => setProductSku(e.target.value)} /></Field>}
      <Field label="Categoria"><input required maxLength={80} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className={inputClass} list="retail-categories" placeholder="Laticínios & Ovos" /><datalist id="retail-categories">{['Hortifruti & Feira', 'Laticínios & Ovos', 'Carnes & Aves', 'Cereais & Grãos', 'Mercearia'].map(c => <option key={c}>{c}</option>)}</datalist></Field>
      <Field label="URL HTTPS da imagem (opcional)"><input type="url" pattern="https://.*" value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} className={inputClass} placeholder="https://..." /></Field><div className="flex items-center gap-3"><Photo url={form.image_url} name={form.name || 'Prévia do produto'} size={96} /><span className="text-xs text-slate-500">Prévia da imagem que aparecerá no app. Use uma URL pública acessível.</span></div>
      <details open={!!(form.image_credit || form.image_credit_url)} className="rounded-xl border border-slate-200 p-3 md:col-span-2">
        <summary className="cursor-pointer text-xs font-semibold text-slate-700">Créditos e licença da imagem (opcional)</summary>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <Field label="Autor / licença"><input maxLength={500} value={form.image_credit || ''} onChange={e => setForm({ ...form, image_credit: e.target.value })} className={inputClass} placeholder="Ex: Autor · CC-BY-SA 4.0" /></Field>
          <Field label="Link da fonte e licença"><input type="url" maxLength={1000} value={form.image_credit_url || ''} onChange={e => setForm({ ...form, image_credit_url: e.target.value })} className={inputClass} placeholder="https://..." /></Field>
        </div>
      </details>
      <div className="grid grid-cols-2 gap-3"><Field label="Peso, volume ou unidades da embalagem"><input required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" value={form.package_net_value} onChange={e => setForm({ ...form, package_net_value: e.target.value })} className={inputClass} placeholder="200" /></Field><Field label="Unidade"><select className={inputClass} value={form.package_unit} onChange={e => setForm({ ...form, package_unit: e.target.value as CardDraft['package_unit'] })}><option value="g">Gramas (g)</option><option value="ml">Mililitros (ml)</option><option value="un">Unidades (un)</option></select></Field></div>

      {form.package_unit !== (card?.package_unit || (ingredient?.unit === 'L' ? 'ml' : ingredient?.unit === 'un' ? 'un' : 'g')) && <p className="text-sm text-amber-900 md:col-span-2">Você alterou a unidade. Confira a quantidade da embalagem e os nutrientes. Os valores não são convertidos automaticamente.</p>}
    </fieldset>

    <fieldset disabled={busy} className="rounded-xl border border-slate-200 p-4"><legend className="px-1 text-sm font-bold">Informação nutricional da embalagem inteira</legend><p className="mb-3 text-xs text-slate-600">Use uma referência média ou preencha conforme o rótulo. Os valores abaixo correspondem à embalagem inteira.</p>
      <GroceryNutritionAssistant key={`${form.name}|${form.package_net_value}|${form.package_unit}`} name={form.name} amount={number(form.package_net_value)} unit={form.package_unit} disabled={busy} onApply={setFacts} />
      {referenced && <div className="mb-3 rounded-xl bg-slate-50 p-3 text-sm"><p>Base: {referenced.food_name} • <a className="underline" href={referenced.source_url} target="_blank" rel="noopener noreferrer">{referenced.source_name}</a> • {referenced.source_version}.</p><p>{editedReference ? 'Valores ajustados manualmente após a sugestão.' : 'Valores médios calculados a partir da referência conferida.'}</p><button type="button" className={buttonClass + ' mt-2'} disabled={busy} onClick={() => setFacts(facts.map(f => { const { reference: _reference, ...manual } = f; void _reference; return manual }))}>Usar preenchimento manual</button></div>}
      {staleReference && <p role="alert" className="mb-3 text-sm text-amber-900">O alimento ou a embalagem mudou. Recalcule e confira a sugestão, ou escolha o preenchimento manual antes de salvar.</p>}
      <details open={!referenced} className="rounded-xl border border-slate-200 p-3"><summary className="cursor-pointer text-sm font-semibold">Revisar ou ajustar nutrientes ({facts.length})</summary><div className="mt-3 space-y-2">{facts.map((fact, index) => <div key={fact.key} className="grid grid-cols-[1fr_5rem_7rem_auto] items-end gap-2"><Field label="Nutriente"><input required className={inputClass} value={fact.label} onChange={e => setFacts(facts.map((f,i) => i === index ? { ...f, label: e.target.value } : f))} /></Field><Field label="Unidade"><input required className={inputClass} value={fact.unit} onChange={e => setFacts(facts.map((f,i) => i === index ? { ...f, unit: e.target.value } : f))} /></Field><Field label="Valor"><input required min="0" inputMode="decimal" className={inputClass} value={fact.value} onChange={e => setFacts(facts.map((f,i) => i === index ? { ...f, value: e.target.value } : f))} /></Field><button type="button" className={buttonClass} aria-label={`Excluir ${fact.label}`} onClick={() => setFacts(facts.filter((_,i) => i !== index))}>Excluir</button></div>)}</div><button type="button" className={buttonClass + ' mt-3'} onClick={() => setFacts([...facts, { key: `nutriente-${crypto.randomUUID()}`, label: '', unit: 'g', value: 0 }])}><Plus size={15}/>Adicionar nutriente</button></details></fieldset>
    <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.active} disabled={busy} onChange={e => setForm({ ...form, active: e.target.checked })} />Disponível no catálogo</label>
    <p className="text-xs text-slate-500">Escolha uma embalagem adequada ao período e ao número de pessoas. O preço observado é registrado com fonte e data para estimativa. Embalagens maiores não substituem automaticamente esta seleção.</p>
    <button disabled={busy || staleReference} className={primaryClass} type="submit">{busy ? 'Salvando...' : 'Salvar alimento'}</button>
  </form>
}

function MarketForm({ market, busy, onClose, onSave }: { market?: RetailMarket; busy: boolean; onClose: () => void; onSave: (payload: Record<string, unknown>) => Promise<void> }) {
  const [form, setForm] = useState<RetailMarket>(() => market || { id: `mercado-${crypto.randomUUID()}`, name: '', logo_url: '', website_url: '', active: true, cart_type: 'VTEX', cart_url_template: null })
  return <form onSubmit={e => { e.preventDefault(); void onSave(form) }} className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5">
    <h3 className="font-bold">{market ? 'Editar supermercado' : 'Novo supermercado'}</h3>
    <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2"><Field label="Nome do supermercado"><input required maxLength={200} className={inputClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field><Field label="Site da fonte (opcional)"><input type="url" className={inputClass} value={form.website_url} onChange={e => setForm({ ...form, website_url: e.target.value })} /></Field><Field label="URL HTTPS do logotipo (opcional)"><input type="url" pattern="https://.*" className={inputClass} value={form.logo_url} onChange={e => setForm({ ...form, logo_url: e.target.value })} /></Field><Photo url={form.logo_url} name={form.name || 'Prévia do logotipo'} /></fieldset>
    <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2">
      <Field label="Tipo de carrinho"><select className={inputClass} value={form.cart_type || 'VTEX'} onChange={e => setForm({ ...form, cart_type: e.target.value as RetailMarket['cart_type'] })}>{['VTEX', 'SHOPIFY', 'CUSTOM_PARAM', 'ASSISTED'].map(type => <option key={type}>{type}</option>)}</select></Field>
      <Field label="URL do carrinho (opcional)"><input type="url" maxLength={2000} className={inputClass} value={form.cart_url_template || ''} placeholder="https://loja.com/checkout/cart/add?{items}" onChange={e => setForm({ ...form, cart_url_template: e.target.value.trim() || null })} /></Field>
      <p className="text-xs text-slate-500 md:col-span-2">Use {'{items}'} onde os produtos devem entrar na URL. No modo assistido, o app usa os links individuais dos produtos.</p>
    </fieldset>
    <label className="flex items-center gap-2 text-sm"><input disabled={busy} type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} />Mercado disponível como fonte de referência</label>
    <div className="flex gap-2"><button type="submit" disabled={busy} className={primaryClass}>Salvar supermercado</button><button disabled={busy} type="button" className={buttonClass} onClick={onClose}>Cancelar</button></div>
  </form>
}

function MarketQuotes({ card, markets, busy, onSave }: { card: RetailCard; markets: RetailMarket[]; busy: boolean; onSave: (mutation: RetailMutation) => Promise<boolean> }) {
  const [marketId, setMarketId] = useState(markets[0]?.id || '')
  const market = markets.find(m => m.id === marketId)
  return <section className="space-y-3 rounded-xl border border-slate-200 p-4">
    <h4 className="font-bold">Cotações por supermercado</h4>
    <Field label="Supermercado da cotação"><select disabled={busy} className={inputClass} value={marketId} onChange={e => setMarketId(e.target.value)}>{markets.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
    {market ? <QuoteForm key={marketId} card={card} market={market} busy={busy} onSave={onSave} /> : <p>Cadastre um supermercado ativo para adicionar cotações.</p>}
  </section>
}

function QuoteForm({ card, market, busy, onSave }: { card: RetailCard; market: RetailMarket; busy: boolean; onSave: (mutation: RetailMutation) => Promise<boolean> }) {
  const quote = card.markets.find(q => q.market_id === market.id)
  const [price, setPrice] = useState(quote ? String(quote.price) : '')
  const [sku, setSku] = useState(quote?.product_sku || '')
  const [url, setUrl] = useState(quote?.product_store_url || '')
  const [inStock, setInStock] = useState(quote?.in_stock ?? true)
  const [date, setDate] = useState(quote?.last_updated.slice(0,10) || new Date().toISOString().slice(0,10))
  return <form className="space-y-3" onSubmit={e => {
    e.preventDefault()
    const payload: RetailQuoteInput = { card_id: card.id, market_id: market.id, price: number(price), product_sku: sku.trim() || null, product_store_url: url.trim() || null, in_stock: inStock, last_updated: new Date(date + 'T00:00:00Z').toISOString(), last_verified_at: new Date().toISOString() }
    void onSave({ kind: 'quote', payload })
  }}>
    <fieldset disabled={busy} className="grid gap-3 md:grid-cols-2">
      <Field label="Preço da embalagem (R$)"><input required type="number" min="0.01" step="0.01" className={inputClass} value={price} onChange={e => setPrice(e.target.value)} /></Field>
      <Field label="SKU do produto no mercado"><input maxLength={200} className={inputClass} value={sku} onChange={e => setSku(e.target.value)} /></Field>
      <Field label="Link direto do produto"><input type="url" className={inputClass} value={url} onChange={e => setUrl(e.target.value)} /></Field>
      <Field label="Data da pesquisa"><input required type="date" max={new Date().toISOString().slice(0,10)} className={inputClass} value={date} onChange={e => setDate(e.target.value)} /></Field>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={inStock} onChange={e => setInStock(e.target.checked)} />Disponível em estoque</label>
    </fieldset>
    <button type="submit" disabled={busy} className={primaryClass}>Salvar cotação em {market.name}</button>
  </form>
}
