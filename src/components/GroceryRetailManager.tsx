'use client'

import { useEffect, useRef, useState, useId, cloneElement, isValidElement, type ReactElement, type FormEvent, type ReactNode } from 'react'
import Image from 'next/image'
import { ExternalLink, Plus, RefreshCw, Search } from 'lucide-react'
import GroceryPriceManager, { type IngredientCatalogView } from './GroceryPriceManager'
import GroceryTransferPanel from './GroceryTransferPanel'
import GroceryNutritionAssistant from './GroceryNutritionAssistant'
import { referenceIsStale, referenceWasEdited } from '@/lib/grocery-nutrition-reference'
import { curationQuoteDrafts, curationAverage, curationPackage, curationFood, type CurationPackageUnit, type CurationQuoteDraft } from '@/lib/grocery-curation'
import { buildCatalog, packageLabel, type CatalogEntry } from '@/lib/grocery-catalog'
import type { GroceryIngredient } from '@/lib/gateway'
import type { NutritionFact, RetailCard, RetailMarket, RetailMutation, RetailSnapshot, RetailCardInput, RetailFoodInput } from '@/lib/grocery-retail'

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
      await reload(); setNotice('Ficha salva. Alimento e todas as cotações foram atualizados juntos.')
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
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">{selectedCard?.name || selectedIngredient?.name || 'Novo alimento'}</h3><p className="text-sm text-slate-600">Edite a ficha e os preços de todos os mercados; salve tudo de uma vez.</p></div><button disabled={busy} className={buttonClass} onClick={() => setSelection(null)}>Fechar edição</button></header>
      {linkedCards.length > 0 && <div className="flex flex-wrap gap-2">{linkedCards.map(card => <button key={card.id} className={buttonClass} aria-pressed={selectedCard?.id === card.id} disabled={busy} onClick={() => setSelection({ ingredientSlug: selection.ingredientSlug, cardId: card.id })}>{card.name} • {packageLabel(card)}{!card.active ? ' (inativo)' : ''}</button>)}{selectedIngredient && <button className={buttonClass} onClick={() => setSelection({ ingredientSlug: selectedIngredient.slug, cardId: null, creating: true })}>Adicionar outra embalagem</button>}</div>}
      <CardForm key={selectedCard ? `${selectedCard.id}:${JSON.stringify(selectedCard.markets)}` : `new:${selection.ingredientSlug || ''}`} card={selectedCard} ingredient={selectedIngredient} markets={catalog.markets.filter(m => m.active)} busy={busy} onSave={async payload => {
        if (await saveProduct({ kind: 'food', payload })) { setSelection(null); view.actions.reload() }
      }} />
      {selectedCard && <p className="text-xs text-slate-500">Listas e históricos existentes são preservados. O app consulta o catálogo atualizado.</p>}
    </section>}
    {!view.loading && !view.error && !visible.length && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">Nenhum item corresponde aos filtros.</p>}
    {!view.error && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{visible.map(entry => <UnifiedCard key={entry.key} entry={entry} busy={busy} onEdit={() => openEntry(entry)} onDelete={entry.ingredient && !entry.cards.length ? () => view.actions.remove(entry.ingredient!) : undefined} />)}</div>}
  </div>
}

function UnifiedCard({ entry, busy, onEdit, onDelete }: { entry: CatalogEntry; busy: boolean; onEdit: () => void; onDelete?: () => void }) {
  const card = entry.cards.find(c => c.active) || entry.cards[0]
  return <article className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <button disabled={busy} className="flex gap-3 text-left disabled:opacity-50" onClick={onEdit} aria-label={`Editar ${entry.name}`}><Photo url={card?.image_url || ''} name={entry.name} /><span><span className="block font-bold">{entry.name}</span><span className="block text-sm text-slate-500">{entry.category}</span><span className="block text-sm font-semibold">{card ? `Embalagem de ${packageLabel(card)}` : 'Definir embalagem'}</span></span></button>
    <p className="text-xs">{entry.active ? 'Disponível no catálogo' : 'Alimento inativo'}{card ? ` • ${Number(card.kcal_per_package).toLocaleString('pt-BR')} kcal / embalagem` : ' • Completar dados'}</p>
    {card && <div className="rounded-xl bg-slate-50 p-3 text-xs"><p className="font-semibold">{Number(card.price_avg) > 0 ? `Média consolidada: ${money(card.price_avg)}` : 'Sem cotações'}</p><p>{card.markets.length ? `${card.markets.length} mercado(s) cotado(s)` : 'Preencha os preços dos supermercados na ficha.'}</p></div>}
    <button className={buttonClass + ' mt-auto w-full'} disabled={busy} onClick={onEdit}>{card ? 'Editar ficha e cotações' : 'Completar cadastro'}</button>
    {onDelete && <button className={buttonClass + ' w-full text-red-700'} disabled={busy} onClick={onDelete} aria-label={'Excluir alimento ' + entry.name}>Excluir alimento</button>}
  </article>
}

type CardDraft = Omit<RetailCardInput, 'package_net_value' | 'package_unit' | 'price_avg'> & {
  package_net_value: string; package_unit: CurationPackageUnit
}
function defaultFacts(): NutritionFact[] { return [
  { key: 'calories', label: 'Calorias', unit: 'kcal', value: '' },
  { key: 'carbohydrates', label: 'Carboidratos', unit: 'g', value: 0 },
  { key: 'protein', label: 'Proteínas', unit: 'g', value: 0 },
  { key: 'fat', label: 'Gorduras', unit: 'g', value: 0 },
  { key: 'fiber', label: 'Fibras alimentares', unit: 'g', value: 0 },
] }
export function CardForm({ card, ingredient, markets, busy, onSave }: { card?: RetailCard; ingredient?: GroceryIngredient | null; markets: RetailMarket[]; busy: boolean; onSave: (payload: RetailFoodInput) => Promise<void> }) {
  const [form, setForm] = useState<CardDraft>(() => card ? { ...card, package_net_value: String(card.package_net_value) } : {
    id: `produto-${crypto.randomUUID()}`, name: ingredient?.name || '', category: ingredient?.group || '', image_url: '', image_credit: '', image_credit_url: '', barcode_ean: '', package_display: '',
    package_net_value: ingredient ? '1' : '', package_unit: ingredient?.unit === 'kg' ? 'kg' : ingredient?.unit === 'L' ? 'L' : 'un',
    kcal_per_package: 0, carbs_g: 0, protein_g: 0, fat_g: 0, fiber_g: null, nutrition_facts: defaultFacts(), linked_ingredient_slug: ingredient?.slug || null, clinical_tags: defaultClinicalTags, active: true,
  })
  const [quotes, setQuotes] = useState(() => curationQuoteDrafts(markets, card))
  const [formError, setFormError] = useState('')
  const [facts, setFacts] = useState<NutritionFact[]>(() => card?.nutrition_facts?.length ? card.nutrition_facts : card ? [
    { key: 'calories', label: 'Calorias', unit: 'kcal', value: card.kcal_per_package },
    { key: 'carbohydrates', label: 'Carboidratos', unit: 'g', value: card.carbs_g },
    { key: 'protein', label: 'Proteínas', unit: 'g', value: card.protein_g },
    { key: 'fat', label: 'Gorduras', unit: 'g', value: card.fat_g },
    ...(card.fiber_g == null ? [] : [{ key: 'fiber', label: 'Fibras alimentares', unit: 'g', value: card.fiber_g }]),
  ] : defaultFacts())
  const baseUnit = form.package_unit === 'kg' ? 'g' : form.package_unit === 'L' ? 'ml' : form.package_unit
  const baseAmount = number(form.package_net_value) * (form.package_unit === 'kg' || form.package_unit === 'L' ? 1000 : 1)
  const referenced = facts.find(fact => fact.reference)?.reference
  const staleReference = referenceIsStale(facts, form.name, baseAmount, baseUnit)
  const editedReference = facts.some(referenceWasEdited)
  const tooManyMarkets = quotes.length > 10
  const average = curationAverage(quotes)
  function editQuote(index: number, changes: Partial<CurationQuoteDraft>) { setQuotes(quotes.map((row, i) => i === index ? { ...row, ...changes } : row)) }
  async function submit(e: FormEvent) {
    e.preventDefault()
    setFormError('')
    if (staleReference || tooManyMarkets) return
    try {
      const savedFacts = facts.map(fact => {
        const value = number(String(fact.value))
        if (!String(fact.value).trim() || !Number.isFinite(value) || value < 0) throw new Error('Preencha valores nutricionais válidos e não negativos.')
        return { ...fact, value }
      })
      const payload: RetailCardInput = {
        id: form.id, name: form.name, category: form.category, active: form.active,
        image_url: form.image_url, image_credit: form.image_credit?.trim() || null, image_credit_url: form.image_credit_url?.trim() || null,
        barcode_ean: form.barcode_ean, ...curationPackage(form.package_net_value, form.package_unit),
        linked_ingredient_slug: ingredient?.slug || form.linked_ingredient_slug, clinical_tags: defaultClinicalTags,
        nutrition_facts: savedFacts,
        kcal_per_package: savedFacts.find(f => f.key === 'calories')?.value || 0,
        carbs_g: savedFacts.find(f => f.key === 'carbohydrates')?.value || 0,
        protein_g: savedFacts.find(f => f.key === 'protein')?.value || 0,
        fat_g: savedFacts.find(f => f.key === 'fat')?.value || 0,
        fiber_g: savedFacts.find(f => f.key === 'fiber')?.value ?? null,
      }
      await onSave(curationFood(payload, quotes))
    } catch (e) { setFormError(e instanceof Error ? e.message : 'Revise a ficha e as cotações.') }
  }
  return <form onSubmit={e => void submit(e)} className="space-y-5" aria-label="Ficha única de curadoria">
    <fieldset disabled={busy} className="grid gap-4 rounded-xl border border-slate-200 p-4 md:grid-cols-2">
      <legend className="px-1 font-bold">Ficha do alimento</legend>
      <Field label="Nome do alimento"><input required maxLength={200} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputClass} /></Field>
      <Field label="Categoria"><input required maxLength={80} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className={inputClass} list="retail-categories" /><datalist id="retail-categories">{['Hortifruti & Feira', 'Laticínios & Ovos', 'Carnes & Aves', 'Cereais & Grãos', 'Mercearia'].map(c => <option key={c}>{c}</option>)}</datalist></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Conteúdo líquido"><input required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" value={form.package_net_value} onChange={e => setForm({ ...form, package_net_value: e.target.value })} className={inputClass} /></Field><Field label="Unidade"><select className={inputClass} value={form.package_unit} onChange={e => setForm({ ...form, package_unit: e.target.value as CurationPackageUnit })}>{['g', 'kg', 'ml', 'L', 'un'].map(unit => <option key={unit}>{unit}</option>)}</select></Field></div>
      <Field label="Código de barras EAN-13 (opcional)"><input inputMode="numeric" pattern="[0-9]{13}" maxLength={13} className={inputClass} value={form.barcode_ean || ''} onChange={e => setForm({ ...form, barcode_ean: e.target.value })} placeholder="13 dígitos" /></Field>
      <Field label="Link 1: imagem do produto (HTTPS)"><input type="url" pattern="https://.*" value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} className={inputClass} placeholder="https://..." /></Field>
      <Field label="Link 2: crédito/licença da imagem"><input type="url" maxLength={1000} value={form.image_credit_url || ''} onChange={e => setForm({ ...form, image_credit_url: e.target.value })} className={inputClass} placeholder="https://..." /></Field>
      <div className="flex items-center gap-3"><Photo url={form.image_url} name={form.name || 'Prévia do produto'} size={80} /><span className="text-xs text-slate-500">Prévia da imagem no app.</span></div>
      <Field label="Autor / licença (opcional)"><input maxLength={500} value={form.image_credit || ''} onChange={e => setForm({ ...form, image_credit: e.target.value })} className={inputClass} /></Field>
    </fieldset>

    <fieldset disabled={busy} className="space-y-3 rounded-xl border border-slate-200 p-4">
      <legend className="px-1 font-bold">Curadoria multimercados</legend>
      <p className="text-xs text-slate-600">Preço vazio indica ausência de cotação e remove o preço anterior desse mercado ao salvar.</p>
      {tooManyMarkets && <p role="alert" className="text-sm text-red-800">A ficha permite até 10 supermercados. Ajuste os mercados ativos antes de salvar.</p>}
      {!quotes.length && <p className="text-sm text-slate-600">Cadastre supermercados ativos para preencher cotações. Você pode salvar a ficha sem preços.</p>}
      {!!quotes.length && <div className="overflow-x-auto" role="region" aria-label="Preços de todos os supermercados" tabIndex={0}>
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead><tr>{['Supermercado', 'Preço (R$)', 'SKU no mercado', 'Link direto do produto', 'Em estoque', 'Data da checagem'].map(label => <th key={label} scope="col" className="px-2 py-2 font-semibold">{label}</th>)}</tr></thead>
          <tbody>{quotes.slice(0, 10).map((row, index) => {
            const market = markets.find(m => m.id === row.market_id)!
            return <tr key={row.market_id} data-market-id={row.market_id} className="border-t border-slate-100 align-top">
              <th scope="row" className="min-w-44 px-2 py-3"><div className="flex items-center gap-2"><Photo url={market.logo_url} name={market.name} size={32} /><span>{market.name}</span></div></th>
              <td className="w-32 px-2 py-2"><input aria-label={`Preço em ${market.name}`} inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" value={row.price} onChange={e => editQuote(index, { price: e.target.value })} placeholder="Não cotado" className={inputClass} /></td>
              <td className="w-40 px-2 py-2"><input aria-label={`SKU em ${market.name}`} maxLength={200} value={row.product_sku} onChange={e => editQuote(index, { product_sku: e.target.value })} className={inputClass} /></td>
              <td className="min-w-64 px-2 py-2"><input aria-label={`Link do produto em ${market.name}`} type="url" value={row.product_store_url} onChange={e => editQuote(index, { product_store_url: e.target.value })} className={inputClass} placeholder="https://..." /></td>
              <td className="px-2 py-5 text-center"><input aria-label={`Em estoque em ${market.name}`} type="checkbox" checked={row.in_stock} onChange={e => editQuote(index, { in_stock: e.target.checked })} /></td>
              <td className="w-44 px-2 py-2"><input aria-label={`Data da checagem em ${market.name}`} type="date" required={!!row.price.trim()} max={new Date().toISOString().slice(0,10)} value={row.date} onChange={e => editQuote(index, { date: e.target.value })} className={inputClass} /></td>
            </tr>
          })}</tbody>
        </table>
      </div>}
      <p className="text-sm font-semibold">Média consolidada: <output aria-live="polite">{average == null ? 'Sem cotações válidas' : money(average)}</output></p>
    </fieldset>

    <details open={!card || staleReference || undefined} className="rounded-xl border border-slate-200 p-4">
      <summary className="cursor-pointer text-sm font-bold">Detalhes nutricionais da embalagem ({facts.length} nutrientes)</summary>
      <fieldset disabled={busy} className="mt-3 space-y-3">
        <GroceryNutritionAssistant key={`${form.name}|${baseAmount}|${baseUnit}`} name={form.name} amount={baseAmount} unit={baseUnit} disabled={busy} onApply={setFacts} />
        {referenced && <div className="rounded-xl bg-slate-50 p-3 text-sm"><p>Base: {referenced.food_name} • <a className="underline" href={referenced.source_url} target="_blank" rel="noopener noreferrer">{referenced.source_name}</a> • {referenced.source_version}.</p><p>{editedReference ? 'Valores ajustados manualmente após a sugestão.' : 'Valores calculados a partir da referência conferida.'}</p><button type="button" className={buttonClass + ' mt-2'} onClick={() => setFacts(facts.map(f => { const { reference: _reference, ...manual } = f; void _reference; return manual }))}>Usar preenchimento manual</button></div>}
        {staleReference && <p role="alert" className="text-sm text-amber-900">O alimento ou a embalagem mudou. Confira os nutrientes antes de salvar.</p>}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{facts.map((fact, index) => <Field key={fact.key} label={`${fact.label} (${fact.unit})`}><input required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" value={fact.value} onChange={e => setFacts(facts.map((f, i) => i === index ? { ...f, value: e.target.value } : f))} className={inputClass} /></Field>)}</div>
      </fieldset>
    </details>
    <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.active} disabled={busy} onChange={e => setForm({ ...form, active: e.target.checked })} />Disponível no catálogo</label>
    {formError && <p role="alert" className="text-sm text-red-800">{formError}</p>}
    <button disabled={busy || staleReference || tooManyMarkets} className={primaryClass} type="submit">{busy ? 'Salvando...' : 'Salvar Alimento & Todas as Cotações'}</button>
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
