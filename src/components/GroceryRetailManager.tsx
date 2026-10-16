'use client'

import { useEffect, useRef, useState, useId, cloneElement, isValidElement, type ReactElement, type FormEvent, type ReactNode } from 'react'
import Image from 'next/image'
import { ExternalLink, Plus, RefreshCw, Search } from 'lucide-react'
import GroceryPriceManager, { type IngredientCatalogView } from './GroceryPriceManager'
import GroceryTransferPanel from './GroceryTransferPanel'
import GroceryEditorialWorkspace, { ResearchForm, type Save } from './GroceryEditorialWorkspace'
import { buildCatalog, packageLabel, productOffers, usableOffer, type CatalogEntry } from '@/lib/grocery-catalog'
import type { EditionSnapshot } from '@/lib/grocery-editorial'
import type { GroceryIngredient } from '@/lib/gateway'
import { ingredientUnitPrice } from '@/lib/grocery-ingredient-prices'
import type { NutritionFact, RetailCard, RetailMarket, RetailMutation, RetailSnapshot } from '@/lib/grocery-retail'

const money = (value: number | string) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const number = (value: string) => Number(value.trim().replace(',', '.'))
const inputClass = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600'
const buttonClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50'
const primaryClass = buttonClass + ' border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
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
  async function reload() {
    setLoading(true)
    try { setSnapshot(await request<RetailSnapshot>('/api/admin/grocery-retail')); setError('') }
    catch (e) { setError(e instanceof Error ? e.message : 'Falha ao carregar catálogo.') }
    finally { setLoading(false) }
  }
  useEffect(() => { const timer = setTimeout(() => { void reload() }, 0); return () => clearTimeout(timer) }, [])
  async function save(mutation: RetailMutation) {
    setBusy(true); setError(''); setNotice('')
    try {
      await request('/api/admin/grocery-retail', 'PUT', mutation)
      await reload(); setNotice('Cadastro salvo. Os preços de cada supermercado são registrados nas ofertas da edição.')
      return true
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao salvar.'); return false }
    finally { setBusy(false) }
  }
  return <section className="space-y-5 text-slate-900">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold">Central da lista de compras</h2><p className="mt-1 text-sm text-slate-600">Uma base de ingredientes e produtos, com embalagens e ofertas para os packs de 7, 14 ou 30 dias.</p></div>
      <button className={buttonClass} disabled={loading || busy} onClick={() => { void reload(); setCatalogRefresh(n => n + 1) }}><RefreshCw size={16} />Atualizar</button></header>
    <nav aria-label="Gestão da lista de compras" className="flex flex-wrap gap-2">{([['ingredients', 'Alimentos e ofertas'], ['markets', 'Supermercados']] as const).map(([key, label]) => <button key={key} onClick={() => setTab(key)} className={`${buttonClass} ${tab === key ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'bg-white'}`} aria-pressed={tab === key}>{label}</button>)}</nav>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    <div hidden={tab !== 'ingredients'}><GroceryEditorialWorkspace catalog={snapshot} onCatalog={() => setTab('ingredients')} onMarkets={() => setTab('markets')}
      renderResearch={(edition, locked, saveQuote, acceptImported) => <GroceryPriceManager key={catalogRefresh} onSaved={async () => { await reload(); setNotice('Alimento atualizado.'); setCatalogRefresh(n => n + 1) }} onDeleted={async () => { await reload(); setNotice('Alimento excluído da base.'); setCatalogRefresh(n => n + 1) }} renderCatalog={view => <UnifiedCatalog view={view} catalog={snapshot} edition={edition} busy={busy || loading} quoteBusy={locked} saveProduct={save} saveQuote={saveQuote} onTransferred={async updated => { if (updated) acceptImported(updated); await reload() }} />} />}
    /></div>
    {tab === 'markets' && <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">Somente supermercados cadastrados e ativos podem receber novas ofertas.</p><button disabled={busy || loading} className={primaryClass} onClick={() => setMarketEditor('new')}><Plus size={16} />Novo supermercado</button></div>
      {marketEditor && <MarketForm key={marketEditor === 'new' ? 'new' : marketEditor.id} market={marketEditor === 'new' ? undefined : marketEditor} busy={busy} onClose={() => setMarketEditor(null)} onSave={async payload => { if (await save({ kind: 'market', payload })) setMarketEditor(null) }} />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{snapshot.markets.map(market => <article key={market.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"><div className="flex items-center gap-3"><Photo url={market.logo_url} name={market.name} /><div><h3 className="font-bold">{market.name}</h3><p className="text-sm text-slate-500">{market.active ? 'Ativo' : 'Inativo'}</p></div></div><Link url={market.website_url}>Abrir loja</Link><button className={buttonClass + ' w-full'} disabled={busy} onClick={() => setMarketEditor(market)}>Editar supermercado</button></article>)}</div>
    </div>}
  </section>
}

type ProductSelection = { ingredientSlug: string | null; cardId: string | null; creating?: boolean }
function UnifiedCatalog({ view, catalog, edition, busy, quoteBusy, saveProduct, saveQuote, onTransferred }: {
  view: IngredientCatalogView; catalog: RetailSnapshot; edition: EditionSnapshot | null
  busy: boolean; quoteBusy: boolean; saveProduct: (mutation: RetailMutation) => Promise<boolean>; saveQuote: Save; onTransferred: (edition?: EditionSnapshot) => Promise<void>
}) {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('active')
  const [category, setCategory] = useState('')
  const [existingCardId, setExistingCardId] = useState('')
  const [selection, setSelection] = useState<ProductSelection | null>(null)
  const editorRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (selection) { editorRef.current?.focus({ preventScroll: true }); editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
  }, [selection])
  const entries = buildCatalog(view.items, catalog.cards)
  const visible = entries.filter(entry => (!search || `${entry.name} ${entry.cards.map(c => c.name).join(' ')}`.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))) &&
    (!category || entry.category === category) && (status === 'all' || (status === 'active' ? entry.active || entry.cards.some(c => c.active) : status === 'incomplete' ? !entry.cards.length : !entry.active && !entry.cards.some(c => c.active))))
  const selectedIngredient = view.items.find(i => i.slug === selection?.ingredientSlug) || null
  const selectedCard = catalog.cards.find(c => c.id === selection?.cardId)
  const linkedCards = selection?.ingredientSlug ? catalog.cards.filter(c => c.linked_ingredient_slug === selection.ingredientSlug) : selectedCard ? [selectedCard] : []
  function openEntry(entry: CatalogEntry) {
    setExistingCardId('')
    setSelection({ ingredientSlug: entry.ingredient?.slug || null, cardId: (entry.cards.find(c => c.active) || entry.cards[0])?.id || null })
  }
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">Alimentos e ofertas da semana</h3><p className="text-sm text-slate-600">{entries.length} alimentos • {entries.filter(e => !e.cards.length).length} aguardando embalagem e imagem</p></div><button className={primaryClass} disabled={busy || view.loading} onClick={view.actions.create}><Plus size={16} />Novo alimento</button></div>
    <div className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-4">
      <label className="relative min-w-48 flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input aria-label="Buscar ingrediente ou produto" placeholder="Buscar ingrediente ou produto" className={inputClass + ' mt-0 pl-10'} value={search} onChange={e => setSearch(e.target.value)} /></label>
      <select aria-label="Categoria" className={inputClass + ' mt-0 sm:w-auto'} value={category} onChange={e => setCategory(e.target.value)}><option value="">Todas as categorias</option>{[...new Set(entries.map(e => e.category))].sort().map(c => <option key={c}>{c}</option>)}</select>
      <select aria-label="Situação do cadastro" className={inputClass + ' mt-0 sm:w-auto'} value={status} onChange={e => setStatus(e.target.value)}><option value="active">Ativos</option><option value="all">Todos</option><option value="incomplete">Completar cadastro</option><option value="inactive">Inativos</option></select>
    </div>
    <GroceryTransferPanel catalog={catalog} edition={edition} disabled={busy || view.loading || (quoteBusy && !!edition)} onApplied={async updated => { setSelection(null); await onTransferred(updated) }} />
    {view.loading && <p role="status">Carregando ingredientes...</p>}
    {view.error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-red-800">{view.error}<button className={buttonClass + ' ml-2'} onClick={view.actions.reload}>Tentar novamente</button></div>}
    {selection && <section ref={editorRef} tabIndex={-1} className="scroll-mt-6 space-y-5 rounded-2xl border border-emerald-200 bg-white p-5" aria-label="Edição do produto">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-bold">{selectedCard?.name || selectedIngredient?.name || 'Novo produto'}</h3><p className="text-sm text-slate-600">Ficha e embalagem são comuns. Cada supermercado tem seu próprio link e preço.</p></div><button disabled={busy || quoteBusy && !!edition} className={buttonClass} onClick={() => setSelection(null)}>Fechar edição</button></header>
      {linkedCards.length > 0 && <div className="flex flex-wrap gap-2">{linkedCards.map(card => <button key={card.id} className={buttonClass} aria-pressed={selectedCard?.id === card.id} disabled={busy || quoteBusy && !!edition} onClick={() => setSelection({ ingredientSlug: selection.ingredientSlug, cardId: card.id })}>{card.name} • {packageLabel(card)}{!card.active ? ' (inativo)' : ''}</button>)}{selectedIngredient && <button className={buttonClass} onClick={() => setSelection({ ingredientSlug: selectedIngredient.slug, cardId: null, creating: true })}>Adicionar outra embalagem</button>}</div>}
      {selectedIngredient && !selectedCard && catalog.cards.some(c => !c.linked_ingredient_slug && ({ g: 'kg', ml: 'L', un: 'un' }[c.package_unit]) === selectedIngredient.unit) && <div className="space-y-2 rounded-xl bg-emerald-50 p-4"><p className="text-sm font-semibold">Já cadastrou este produto? Vincule a embalagem existente para reaproveitar imagem e dados.</p><div className="flex flex-wrap gap-2"><select aria-label="Produto existente para vincular" className={inputClass} value={existingCardId} onChange={e => setExistingCardId(e.target.value)}><option value="">Escolha o produto existente</option>{catalog.cards.filter(c => !c.linked_ingredient_slug && ({ g: 'kg', ml: 'L', un: 'un' }[c.package_unit]) === selectedIngredient.unit).map(c => <option key={c.id} value={c.id}>{c.name} • {packageLabel(c)}</option>)}</select><button className={buttonClass} disabled={busy || !existingCardId} onClick={async () => {
        const existing = catalog.cards.find(c => c.id === existingCardId)
        if (!existing) return
        const { markets: _markets, ...payload } = existing; void _markets
        if (await saveProduct({ kind: 'card', payload: { ...payload, linked_ingredient_slug: selectedIngredient.slug } })) { view.actions.reload(); setSelection({ ingredientSlug: selectedIngredient.slug, cardId: existing.id }) }
      }}>Vincular produto existente</button></div></div>}
      <details open={selection.creating || !selectedCard} className="rounded-xl border border-slate-200 p-4"><summary className="cursor-pointer font-bold">Cadastro completo do alimento e da embalagem</summary><div className="mt-4"><CardForm key={selectedCard?.id || `new:${selection.ingredientSlug || ''}`} card={selectedCard} ingredient={selectedIngredient} ingredients={catalog.ingredients} busy={busy || (quoteBusy && !!edition)} onSave={async (payload, ingredientChanges) => {
        const mutation: RetailMutation = ingredientChanges ? { kind: 'card_with_ingredient', payload: { card: payload, ingredient: ingredientChanges } } : { kind: 'card', payload }
        if (await saveProduct(mutation)) { view.actions.reload(); setSelection({ ingredientSlug: payload.linked_ingredient_slug as string | null, cardId: payload.id as string }) }
      }} /></div></details>
      {selectedCard ? <ProductOffers key={`${edition?.edition.id || 'none'}:${selectedCard.id}`} card={selectedCard} catalog={catalog} edition={edition} busy={busy || quoteBusy} save={saveQuote} /> : <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Salve os dados do produto para adicionar as ofertas dos supermercados.</p>}
      {selectedCard && <button className={buttonClass + (selectedCard.active ? ' text-red-700' : ' text-emerald-800')} disabled={busy || quoteBusy && !!edition} onClick={async () => {
        const { markets: _markets, ...payload } = selectedCard; void _markets
        await saveProduct({ kind: 'card', payload: { ...payload, active: !selectedCard.active } })
      }}>{selectedCard.active ? 'Retirar produto do catálogo' : 'Reativar produto'}</button>}
      {selectedCard && <p className="text-xs text-slate-500">Alterações no cadastro e no rascunho não modificam packs já publicados. Revise e publique novamente para atualizar a edição no app.</p>}
    </section>}
    {!view.loading && !view.error && !visible.length && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">Nenhum item corresponde aos filtros.</p>}
    {!view.error && <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{visible.map(entry => <UnifiedCard key={entry.key} entry={entry} edition={edition} markets={catalog.markets} busy={busy || quoteBusy && !!edition} onEdit={() => openEntry(entry)} onDelete={entry.ingredient ? () => view.actions.remove(entry.ingredient!, entry.cards.length ? 'Este ingrediente está vinculado a ' + entry.cards.length + ' produto(s). Abra “Editar produto e ofertas” e remova o vínculo na ficha de cada embalagem antes de excluir o ingrediente. Produtos, ofertas e packs não são excluídos junto com ele.' : undefined) : undefined} />)}</div>}
  </div>
}

function UnifiedCard({ entry, edition, markets, busy, onEdit, onDelete }: { entry: CatalogEntry; edition: EditionSnapshot | null; markets: RetailMarket[]; busy: boolean; onEdit: () => void; onDelete?: () => void }) {
  const card = entry.cards.find(c => c.active) || entry.cards[0]
  const offers = card ? productOffers(card.id, edition?.quotes || [], markets) : []
  const usable = offers.filter(usableOffer)

  return <article className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
    <button disabled={busy} className="flex gap-3 text-left disabled:opacity-50" onClick={onEdit} aria-label={`Editar ${entry.name}`}><Photo url={card?.image_url || ''} name={entry.name} /><span className="min-w-0"><span className="block font-bold">{entry.name}</span><span className="block text-sm text-slate-500">{entry.category}</span><span className="block text-sm font-semibold">{card ? `Embalagem de ${packageLabel(card)}` : 'Definir embalagem'}</span></span></button>
    <div className="flex flex-wrap gap-2 text-xs"><span className={`rounded-full px-2 py-1 ${entry.active ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{entry.active ? 'Disponível no catálogo' : 'Ingrediente inativo'}</span>{card ? <span className="rounded-full bg-slate-100 px-2 py-1">{Number(card.kcal_per_package).toLocaleString('pt-BR')} kcal / embalagem</span> : <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-900">Completar imagem e dados</span>}</div>
    {card && !card.active && <p className="text-xs text-amber-800">Embalagem retirada do catálogo</p>}
    {entry.cards.length > 1 && <p className="text-xs text-slate-500">{entry.cards.length} embalagens cadastradas • escolha na edição</p>}
    <div className="space-y-1 rounded-xl bg-slate-50 p-3 text-xs"><p className="font-semibold">Ofertas da semana</p>{usable.length ? usable.slice(0, 3).map(offer => <p key={offer.market_id}>{offer.market.name} • <b>{money(offer.price)}</b>{offer.minimum_quantity > 1 || offer.membership_required ? ' • oferta com condições' : ''}</p>) : <p className="text-slate-500">{!edition ? 'Selecione a semana para pesquisar.' : !card ? 'Complete o cadastro para pesquisar.' : 'Sem oferta conferida nesta semana.'}</p>}{offers.some(o => !o.confirmed) && <p className="text-amber-800">Há preços a conferir.</p>}</div>
    <button className={buttonClass + ' mt-auto w-full'} disabled={busy} onClick={onEdit}>{card ? 'Editar produto e ofertas' : 'Completar cadastro'}</button>
    {onDelete && <button className={buttonClass + ' w-full text-red-700'} disabled={busy} onClick={onDelete} aria-label={'Excluir alimento ' + entry.name}>Excluir alimento</button>}
  </article>
}

function ProductOffers({ card, catalog, edition, busy, save }: { card: RetailCard; catalog: RetailSnapshot; edition: EditionSnapshot | null; busy: boolean; save: Save }) {
  const [marketId, setMarketId] = useState('')
  const [editing, setEditing] = useState(false)
  const markets = catalog.markets.filter(m => m.active)
  const offers = productOffers(card.id, edition?.quotes || [], catalog.markets)
  const market = markets.find(m => m.id === marketId)
  const quote = offers.find(q => q.market_id === marketId)
  return <section className="space-y-4" aria-label="Ofertas por supermercado">
    <div><h4 className="font-bold">Ofertas por supermercado</h4><p className="mt-1 text-sm text-slate-600">{card.name} • {packageLabel(card)}. Cada link tem seu próprio preço. A informação nutricional permanece na ficha do produto.</p></div>
    {!edition ? <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Selecione ou crie uma edição de preços acima para salvar as ofertas e utilizá-las nos packs.</p> : <>
      <p className="text-xs text-slate-500">Semana: {edition.edition.title}. A lista abaixo está ordenada por preço; confira as condições de cada oferta. Links são verificados manualmente.</p>
      <div className="flex flex-wrap items-end gap-3"><Field label="Supermercado cadastrado"><select className={inputClass} disabled={busy || !card.active} value={marketId} onChange={e => { setMarketId(e.target.value); setEditing(false) }}><option value="">Selecione o supermercado</option>{markets.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field><button className={primaryClass} disabled={busy || !market || !card.active} onClick={() => setEditing(true)}>{quote ? 'Editar oferta deste mercado' : 'Adicionar oferta'}</button></div>
      {!markets.length && <p className="text-sm text-amber-800">Cadastre um supermercado ativo na seção Supermercados.</p>}
      {editing && market && <ResearchForm key={`${card.id}:${market.id}:${quote?.researched_at || ''}`} card={card} market={market} quote={quote} busy={busy} save={save} onClose={() => setEditing(false)} />}
      {!offers.length && <p className="text-sm text-slate-500">Este produto ainda não tem ofertas pesquisadas nesta edição.</p>}
      {offers.map(offer => <article key={offer.market_id} className="space-y-2 rounded-xl border border-slate-200 p-4"><div className="flex flex-wrap justify-between gap-2"><div><h5 className="font-bold">{offer.market.name}</h5><p className="text-xs text-slate-500">{offer.confirmed ? 'Conferido' : 'A conferir'} • {new Date(offer.researched_at).toLocaleString('pt-BR')}</p></div><p className="font-bold">{money(offer.price)} <span className="text-xs font-normal">/ {packageLabel(card)}</span></p></div>
        <p className="text-xs text-slate-500">Equivalente a {money(ingredientUnitPrice(offer.price, card) || 0)}/{card.package_unit === 'g' ? 'kg' : card.package_unit === 'ml' ? 'L' : 'un'} • Compare a mesma embalagem para o pack escolhido.</p>
        {offer.product_store_url && <Link url={offer.product_store_url}>Abrir produto neste mercado</Link>}
        {(offer.conditions || offer.minimum_quantity > 1 || offer.membership_required) && <p className="text-xs text-amber-800">{[offer.conditions, offer.minimum_quantity > 1 ? `Mínimo de ${offer.minimum_quantity} embalagens` : '', offer.membership_required ? 'Exige clube/cadastro' : ''].filter(Boolean).join(' • ')}</p>}
        <div className="flex flex-wrap gap-2"><button className={buttonClass} disabled={busy || !card.active} onClick={() => { setMarketId(offer.market_id); setEditing(true) }}>Editar link e preço</button><button className={buttonClass + ' text-red-700'} disabled={busy} onClick={() => { void save('remove_quote', { card_id: card.id, market_id: offer.market_id }).then(ok => { if (ok && marketId === offer.market_id) setEditing(false) }) }}>Retirar oferta desta edição</button></div>
      </article>)}
      <p className="text-xs text-slate-500">Se uma oferta ficar indisponível, retire-a desta edição e pesquise outro mercado. O comparativo será recalculado com o preço de cada mercado; uma embalagem maior não substitui automaticamente a escolhida.</p>
    </>}
  </section>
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
function CardForm({ card, ingredient, ingredients, busy, onSave }: { card?: RetailCard; ingredient?: GroceryIngredient | null; ingredients: RetailSnapshot['ingredients']; busy: boolean; onSave: (payload: Record<string, unknown>, ingredientChanges?: Record<string, unknown>) => Promise<void> }) {
  const [form, setForm] = useState<CardDraft>(() => card ? { ...card, package_net_value: String(card.package_net_value), kcal_per_package: String(card.kcal_per_package), carbs_g: String(card.carbs_g), protein_g: String(card.protein_g), fat_g: String(card.fat_g), fiber_g: card.fiber_g == null ? '' : String(card.fiber_g), price_avg: String(card.price_avg) } : {
      id: `produto-${crypto.randomUUID()}`, name: ingredient?.name || '', category: ingredient?.group || '', image_url: '', package_display: '', package_net_value: ingredient ? (ingredient.unit === 'un' ? '1' : '1000') : '', package_unit: ingredient?.unit === 'L' ? 'ml' : ingredient?.unit === 'un' ? 'un' : 'g', kcal_per_package: '', carbs_g: '0', protein_g: '0', fat_g: '0', fiber_g: '', nutrition_facts: defaultFacts(), price_avg: ingredient?.price_avg ? String(ingredient.price_avg) : '0', linked_ingredient_slug: ingredient?.slug || null, clinical_tags: [], active: true,
  })
  const numericFields = ['package_net_value', 'kcal_per_package', 'carbs_g', 'protein_g', 'fat_g', 'price_avg'] as const
  const [facts, setFacts] = useState<NutritionFact[]>(() => card?.nutrition_facts?.length ? card.nutrition_facts : card ? [
    { key: 'calories', label: 'Calorias', unit: 'kcal', value: card.kcal_per_package },
    { key: 'carbohydrates', label: 'Carboidratos', unit: 'g', value: card.carbs_g },
    { key: 'protein', label: 'Proteínas', unit: 'g', value: card.protein_g },
    { key: 'fat', label: 'Gorduras', unit: 'g', value: card.fat_g },
    ...(card.fiber_g == null ? [] : [{ key: 'fiber', label: 'Fibras alimentares', unit: 'g', value: card.fiber_g }]),
  ] : defaultFacts())
  const [ingredientForm, setIngredientForm] = useState(() => ingredient ? {
    unit: ingredient.unit, group: ingredient.group || '', minimum: String(ingredient.minimum ?? 0),
    step: String(ingredient.step ?? 1), grams_per_unit: ingredient.grams_per_unit == null ? '' : String(ingredient.grams_per_unit),
    aliases: Array.isArray(ingredient.aliases) ? ingredient.aliases.join(', ') : '', active: ingredient.active,
  } : null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    const payload: Record<string, unknown> = { ...form }
    payload.fiber_g = form.fiber_g.trim() ? number(form.fiber_g) : null
    if (ingredient) {
      payload.name = form.name
      payload.linked_ingredient_slug = ingredient.slug
    }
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
    const ingredientChanges = ingredient?.slug && ingredientForm ? { slug: ingredient.slug, changes: {
      unit: ingredientForm.unit, group: ingredientForm.group, minimum: number(ingredientForm.minimum), step: number(ingredientForm.step),
      grams_per_unit: ingredientForm.unit === 'un' && ingredientForm.grams_per_unit ? number(ingredientForm.grams_per_unit) : null,
      aliases: ingredientForm.aliases.split(',').map(alias => alias.trim()).filter(Boolean), active: ingredientForm.active,
    } } : undefined
    await onSave(payload, ingredientChanges)
  }
  return <form onSubmit={e => void submit(e)} className="space-y-4">
    <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2">
      <Field label="Nome do alimento"><input required maxLength={200} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputClass} placeholder="Manteiga sem sal" /></Field>
      <p className="text-xs text-slate-600 md:col-span-2">{ingredient ? 'O nome salvo aqui também atualiza o alimento correspondente e as outras embalagens vinculadas.' : 'Alimento legado sem vínculo. Selecione abaixo o alimento da base para unificar o cadastro.'}</p>
      <Field label="Categoria / corredor"><input required maxLength={100} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className={inputClass} list="retail-categories" placeholder="Laticínios & Ovos" /><datalist id="retail-categories">{['Hortifruti & Feira', 'Laticínios & Ovos', 'Carnes & Aves', 'Cereais & Grãos', 'Mercearia'].map(c => <option key={c}>{c}</option>)}</datalist></Field>
      <Field label="URL HTTPS da imagem (separada do link de compra)"><input required type="url" pattern="https://.*" value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} className={inputClass} placeholder="https://..." /></Field><div className="flex items-center gap-3"><Photo url={form.image_url} name={form.name || 'Prévia do produto'} size={96} /><span className="text-xs text-slate-500">Prévia da imagem que aparecerá no app. Use uma URL pública acessível.</span></div>
      <Field label="Descrição da embalagem (opcional)"><input maxLength={100} value={form.package_display} onChange={e => setForm({ ...form, package_display: e.target.value })} className={inputClass} placeholder="Pote 200g / Bandeja 12 un" /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Conteúdo da embalagem"><input required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" value={form.package_net_value} onChange={e => setForm({ ...form, package_net_value: e.target.value })} className={inputClass} placeholder="200" /></Field><Field label="Unidade do conteúdo"><select className={inputClass} value={form.package_unit} onChange={e => { const package_unit = e.target.value as CardDraft['package_unit']; const unit = { g: 'kg', ml: 'L', un: 'un' }[package_unit]; const compatible = ingredients.find(i => i.slug === form.linked_ingredient_slug)?.unit === unit; setForm({ ...form, package_unit, linked_ingredient_slug: ingredient || compatible ? form.linked_ingredient_slug : null }) }}><option value="g">Gramas (g)</option><option value="ml">Mililitros (ml)</option><option value="un">Unidades (un)</option></select></Field></div>
      <Field label="Preço base da embalagem (R$)"><input required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" className={inputClass} value={form.price_avg} onChange={e => setForm({ ...form, price_avg: e.target.value })} placeholder="12,90" /></Field>
      {ingredient ? <p className="text-sm text-slate-600">Alimento da despensa: <b>{ingredient.name}</b></p> : <Field label="Alimento correspondente na base"><select required className={inputClass} value={form.linked_ingredient_slug || ''} onChange={e => { const selected = ingredients.find(i => i.slug === e.target.value); setForm({ ...form, linked_ingredient_slug: selected?.slug || null, name: selected?.name || form.name }) }}><option value="">Selecione o alimento</option>{ingredients.filter(i => i.unit === ({ g: 'kg', ml: 'L', un: 'un' }[form.package_unit])).map(i => <option key={i.slug} value={i.slug}>{i.name}</option>)}</select></Field>}
    </fieldset>
    {ingredient && ingredientForm && <fieldset disabled={busy} className="rounded-xl border border-slate-200 p-4"><legend className="px-1 text-sm font-bold">Despensa e regras de compra</legend><p className="mb-3 text-xs text-slate-600">Altere aqui os dados do alimento usados pela lista de compras. O nome e a unidade permanecem sincronizados com a despensa.</p><div className="grid gap-3 md:grid-cols-2"><Field label="Unidade de referência"><select className={inputClass} value={ingredientForm.unit} onChange={e => { const unit = e.target.value as typeof ingredientForm.unit; setIngredientForm({ ...ingredientForm, unit }); setForm({ ...form, package_unit: unit === 'kg' ? 'g' : unit === 'L' ? 'ml' : 'un' }) }}><option value="kg">Quilograma (kg)</option><option value="L">Litro (L)</option><option value="un">Unidade (un)</option></select></Field><Field label="Grupo"><input className={inputClass} value={ingredientForm.group} onChange={e => setIngredientForm({ ...ingredientForm, group: e.target.value })} /></Field><Field label="Sinônimos, separados por vírgula"><input className={inputClass} value={ingredientForm.aliases} onChange={e => setIngredientForm({ ...ingredientForm, aliases: e.target.value })} /></Field><Field label="Passo de compra"><input type="number" min="0" step="any" className={inputClass} value={ingredientForm.step} onChange={e => setIngredientForm({ ...ingredientForm, step: e.target.value })} /></Field><Field label="Quantidade mínima"><input type="number" min="0" step="any" className={inputClass} value={ingredientForm.minimum} onChange={e => setIngredientForm({ ...ingredientForm, minimum: e.target.value })} /></Field>{ingredientForm.unit === 'un' && <Field label="Gramas por unidade"><input type="number" min="0" step="any" className={inputClass} value={ingredientForm.grams_per_unit} onChange={e => setIngredientForm({ ...ingredientForm, grams_per_unit: e.target.value })} /></Field>}<label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={ingredientForm.active} onChange={e => setIngredientForm({ ...ingredientForm, active: e.target.checked })} />Alimento ativo na despensa</label></div></fieldset>}
    <fieldset disabled={busy} className="rounded-xl border border-slate-200 p-4"><legend className="px-1 text-sm font-bold">Informação nutricional da embalagem inteira</legend><p className="mb-3 text-xs text-slate-600">Informe os valores do alimento no estado em que é vendido. Adicione os nutrientes que o rótulo trouxer e remova os que não quiser manter.</p><div className="space-y-2">{facts.map((fact, index) => <div key={fact.key} className="grid grid-cols-[1fr_5rem_7rem_auto] items-end gap-2"><Field label="Nutriente"><input required className={inputClass} value={fact.label} onChange={e => setFacts(facts.map((f,i) => i === index ? { ...f, label: e.target.value } : f))} /></Field><Field label="Unidade"><input required className={inputClass} value={fact.unit} onChange={e => setFacts(facts.map((f,i) => i === index ? { ...f, unit: e.target.value } : f))} /></Field><Field label="Valor"><input required min="0" inputMode="decimal" className={inputClass} value={fact.value} onChange={e => setFacts(facts.map((f,i) => i === index ? { ...f, value: e.target.value } : f))} /></Field><button type="button" className={buttonClass} aria-label={`Excluir ${fact.label}`} onClick={() => setFacts(facts.filter((_,i) => i !== index))}>Excluir</button></div>)}</div><button type="button" className={buttonClass + ' mt-3'} onClick={() => setFacts([...facts, { key: `nutriente-${crypto.randomUUID()}`, label: '', unit: 'g', value: 0 }])}><Plus size={15}/>Adicionar nutriente</button></fieldset>
    <fieldset disabled={busy} className="space-y-2"><legend className="mb-2 text-sm font-bold">Revisão clínica</legend><p className="text-xs text-slate-600">Marque somente após revisão nutricional. Estas opções controlam a visibilidade nas vitrines filtradas por condição.</p>{([['isDiabetesSafe', 'Revisado para diabetes'], ['isHypertensionSafe', 'Revisado para hipertensão']] as const).map(([tag, label]) => <label key={tag} className="mr-5 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.clinical_tags.includes(tag)} onChange={e => setForm({ ...form, clinical_tags: e.target.checked ? [...form.clinical_tags, tag] : form.clinical_tags.filter(t => t !== tag) })} />{label}</label>)}</fieldset>
    <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.active} disabled={busy} onChange={e => setForm({ ...form, active: e.target.checked })} />Disponível no catálogo e para novos packs</label>
    <p className="text-xs text-slate-500">Escolha uma embalagem adequada ao período de 7, 14 ou 30 dias e ao número de pessoas. O preço base da embalagem é uma referência; para registrar o preço atual, adicione a oferta do supermercado na edição da semana. Embalagens maiores não substituem automaticamente esta seleção.</p>
    <button disabled={busy} className={primaryClass} type="submit">{busy ? 'Salvando...' : 'Salvar produto'}</button>
  </form>
}

function MarketForm({ market, busy, onClose, onSave }: { market?: RetailMarket; busy: boolean; onClose: () => void; onSave: (payload: Record<string, unknown>) => Promise<void> }) {
  const [form, setForm] = useState<RetailMarket>(() => market || { id: `mercado-${crypto.randomUUID()}`, name: '', logo_url: '', website_url: '', active: true })
  return <form onSubmit={e => { e.preventDefault(); void onSave(form) }} className="space-y-4 rounded-2xl border border-emerald-200 bg-white p-5">
    <h3 className="font-bold">{market ? 'Editar supermercado' : 'Novo supermercado'}</h3>
    <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2"><Field label="Nome do supermercado"><input required maxLength={200} className={inputClass} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} /></Field><Field label="Site / loja online"><input required type="url" className={inputClass} value={form.website_url} onChange={e => setForm({ ...form, website_url: e.target.value })} /></Field><Field label="URL HTTPS do logotipo"><input required type="url" pattern="https://.*" className={inputClass} value={form.logo_url} onChange={e => setForm({ ...form, logo_url: e.target.value })} /></Field><Photo url={form.logo_url} name={form.name || 'Prévia do logotipo'} /></fieldset>
    <label className="flex items-center gap-2 text-sm"><input disabled={busy} type="checkbox" checked={form.active} onChange={e => setForm({ ...form, active: e.target.checked })} />Mercado ativo nas cotações do app</label>
    <div className="flex gap-2"><button type="submit" disabled={busy} className={primaryClass}>Salvar supermercado</button><button disabled={busy} type="button" className={buttonClass} onClick={onClose}>Cancelar</button></div>
  </form>
}
