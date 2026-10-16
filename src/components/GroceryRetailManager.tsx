'use client'

import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import Image from 'next/image'
import { ExternalLink, Plus, RefreshCw, Search } from 'lucide-react'
import GroceryPriceManager from './GroceryPriceManager'
import GroceryEditorialWorkspace, { ResearchForm, type Save } from './GroceryEditorialWorkspace'
import type { EditionSnapshot } from '@/lib/grocery-editorial'
import type { GroceryIngredient } from '@/lib/gateway'
import { ingredientUnitPrice } from '@/lib/grocery-ingredient-prices'
import type { RetailCard, RetailMarket, RetailMutation, RetailSnapshot } from '@/lib/grocery-retail'

const money = (value: number | string) => Number(value).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const number = (value: string) => Number(value.trim().replace(',', '.'))
const inputClass = 'mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600'
const buttonClass = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50'
const primaryClass = buttonClass + ' border-emerald-700 bg-emerald-700 text-white hover:bg-emerald-800'
function webUrl(url: string) { try { return ['http:', 'https:'].includes(new URL(url).protocol) } catch { return false } }
function Photo({ url, name, size = 72 }: { url: string; name: string; size?: number }) {
  return webUrl(url) && url.startsWith('https://') ? <Image unoptimized src={url} alt={name} width={size} height={size} className="rounded-xl border border-slate-100 bg-white object-contain" style={{ width: size, height: size }} /> : <div className="flex items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-500" style={{ width: size, height: size }}>Sem imagem</div>
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm font-medium text-slate-700">{label}{children}</label>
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
  const [tab, setTab] = useState<'weekly' | 'cards' | 'markets' | 'ingredients'>('ingredients')
  const [snapshot, setSnapshot] = useState<RetailSnapshot>({ cards: [], markets: [], ingredients: [] })
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('active')
  const [ingredientDraft, setIngredientDraft] = useState<GroceryIngredient | null>(null)
  const [cardEditor, setCardEditor] = useState<RetailCard | 'new' | null>(null)
  const [marketEditor, setMarketEditor] = useState<RetailMarket | 'new' | null>(null)

  async function reload() {
    setLoading(true)
    try {
      const data = await request<RetailSnapshot>('/api/admin/grocery-retail')
      setSnapshot(data)
      setError('')
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao carregar catálogo.'); throw e }
    finally { setLoading(false) }
  }
  useEffect(() => { const timer = setTimeout(() => { void reload().catch(() => {}) }, 0); return () => clearTimeout(timer) }, [])

  async function save(mutation: RetailMutation) {
    setBusy(true); setError(''); setNotice('')
    try {
      await request('/api/admin/grocery-retail', 'PUT', mutation)
      setNotice('Base atualizada. Os preços por supermercado são editados nos cards dos ingredientes.')
      await reload()
      return true
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao salvar.'); return false }
    finally { setBusy(false) }
  }
  async function changeAvailability(card: RetailCard) {
    const { markets: _quotes, ...record } = card
    void _quotes
    if (await save({ kind: 'card', payload: { ...record, active: !card.active } })) {
      setCardEditor(null)
      setNotice(card.active
        ? 'Produto retirado do catálogo atual. Para retirar de um pack já publicado, remova-o do rascunho e publique novamente ou retire a publicação inteira.'
        : 'Produto reativado no catálogo. Você pode incluí-lo em novos packs.')
    }
  }
  const visibleCards = snapshot.cards.filter(card => card.name.toLowerCase().includes(search.toLowerCase()) &&
    (!category || card.category === category) && (status === 'all' || card.active === (status === 'active')))
  return <section className="space-y-5 text-slate-900">
    <header className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-xl font-bold">Central da lista de compras</h2>
        <p className="mt-1 max-w-3xl text-sm text-slate-600">Edite os ingredientes da sua base, registre preços nos supermercados cadastrados e compare os packs da semana.</p></div>
      <button className={buttonClass} disabled={loading || busy} onClick={() => void reload().catch(() => {})}><RefreshCw size={16} className={loading ? 'animate-spin' : ''} />Atualizar</button>
    </header>
    <nav aria-label="Gestão da lista de compras" className="flex flex-wrap gap-2">
      {([['ingredients', 'Ingredientes e preços de referência'], ['markets', 'Supermercados']] as const).map(([key, label]) =>
        <button key={key} onClick={() => setTab(key)} className={`${buttonClass} ${(key === 'ingredients' ? tab !== 'markets' : tab === key) ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'bg-white'}`} aria-pressed={key === 'ingredients' ? tab !== 'markets' : tab === key}>{label}</button>)}
    </nav>
    {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
    {loading && <p role="status" className="text-sm text-slate-500">Carregando catálogo...</p>}

    {tab !== 'markets' && <nav aria-label="Ferramentas dos ingredientes" className="flex flex-wrap gap-2">
      <button className={buttonClass} aria-pressed={tab !== 'cards'} onClick={() => setTab('ingredients')}>Ingredientes, preços e packs da semana</button>
      <button className={buttonClass} aria-pressed={tab === 'cards'} onClick={() => setTab('cards')}>Embalagens e produtos vinculados</button>
    </nav>}
    <div hidden={tab === 'markets' || tab === 'cards'}><GroceryEditorialWorkspace catalog={snapshot} onCatalog={() => setTab('cards')} onMarkets={() => setTab('markets')}
      renderResearch={(edition, locked, saveQuote) => <GroceryPriceManager renderMarketEditor={item => <IngredientMarkets key={`${item.slug}:${edition?.edition.id || 'none'}`} item={item} catalog={snapshot} edition={edition} busy={locked} save={saveQuote} onCatalog={() => { setSearch(''); setIngredientDraft(item); setCardEditor(snapshot.cards.find(c => c.linked_ingredient_slug === item.slug) || 'new'); setTab('cards') }} />} />}
    /></div>
    {tab === 'cards' && <>
      <div className="flex flex-wrap gap-3">
        <label className="relative flex-1"><Search size={16} className="absolute left-3 top-3 text-slate-400" /><input aria-label="Buscar produtos" className={inputClass + ' mt-0 pl-10'} value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar produto" /></label>
        <select aria-label="Categoria" className={inputClass + ' mt-0 w-auto'} value={category} onChange={e => setCategory(e.target.value)}><option value="">Todas as categorias</option>{[...new Set(snapshot.cards.map(c => c.category))].map(c => <option key={c}>{c}</option>)}</select>
        <select aria-label="Situação" className={inputClass + ' mt-0 w-auto'} value={status} onChange={e => setStatus(e.target.value)}><option value="all">Ativos e inativos</option><option value="active">Disponíveis no catálogo</option><option value="inactive">Inativos</option></select>
        <button className={primaryClass} disabled={busy || loading} onClick={() => { setIngredientDraft(null); setCardEditor('new'); setError('') }}><Plus size={16} />Novo produto</button>
      </div>
      {cardEditor && <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between gap-3"><h3 className="text-lg font-bold">{cardEditor === 'new' ? 'Novo produto da vitrine' : `Editar ${cardEditor.name}`}</h3><button disabled={busy} className={buttonClass} onClick={() => setCardEditor(null)}>Fechar edição</button></div>
        <CardForm key={cardEditor === 'new' ? `new:${ingredientDraft?.slug || ''}` : cardEditor.id} card={cardEditor === 'new' ? undefined : cardEditor} ingredient={ingredientDraft} ingredients={snapshot.ingredients} busy={busy} onSave={async payload => {
          if (await save({ kind: 'card', payload })) setCardEditor({ ...payload, markets: [] } as unknown as RetailCard)
        }} />
        <div className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">As pesquisas de preços por mercado são organizadas por edição semanal.
          <button className={buttonClass + ' ml-2'} onClick={() => setTab('ingredients')}>Abrir bancada semanal</button>
        </div>
      </div>}
      {!visibleCards.length && !loading && <p className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">Nenhum produto encontrado. Cadastre o primeiro produto com sua embalagem comercial.</p>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visibleCards.map(card => {
        return <article key={card.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex gap-3"><Photo url={card.image_url} name={card.name} /><div className="min-w-0"><h3 className="font-bold">{card.name}</h3><p className="text-sm text-slate-500">{card.category}</p><p className="text-sm font-semibold">{card.package_display}</p></div></div>
          <div className="flex flex-wrap gap-2 text-xs"><span className={`rounded-full px-2 py-1 ${card.active ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-600'}`}>{card.active ? 'Disponível no catálogo' : 'Retirado do catálogo'}</span><span className="rounded-full bg-slate-100 px-2 py-1">{Number(card.kcal_per_package).toLocaleString('pt-BR')} kcal / embalagem</span></div>
          <p className="text-sm">Referência: <b>{money(card.price_avg)}</b></p>
          <button className={buttonClass + ' w-full'} disabled={busy} onClick={() => { setCardEditor(card); setError('') }}>Editar produto</button>
          <button className={buttonClass + ' w-full ' + (card.active ? 'text-red-700' : 'text-emerald-800')} disabled={busy} onClick={() => void changeAvailability(card)}>{card.active ? 'Retirar do catálogo' : 'Reativar produto'}</button>
        </article>
      })}</div>
    </>}

    {tab === 'markets' && <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-slate-600">Cadastre as redes onde você pesquisa. Mercados inativos ficam fora do comparativo no app.</p><button disabled={busy || loading} className={primaryClass} onClick={() => setMarketEditor('new')}><Plus size={16} />Novo supermercado</button></div>
      {marketEditor && <MarketForm key={marketEditor === 'new' ? 'new' : marketEditor.id} market={marketEditor === 'new' ? undefined : marketEditor} busy={busy} onClose={() => setMarketEditor(null)} onSave={async payload => { if (await save({ kind: 'market', payload })) setMarketEditor(null) }} />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{snapshot.markets.map(market => <article key={market.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3"><Photo url={market.logo_url} name={market.name} /><div><h3 className="font-bold">{market.name}</h3><p className="text-sm text-slate-500">{market.active ? 'Ativo' : 'Inativo'}</p></div></div>
        <Link url={market.website_url}>Abrir loja</Link><button className={buttonClass + ' w-full'} disabled={busy} onClick={() => setMarketEditor(market)}>Editar supermercado</button>
      </article>)}</div>
      {!snapshot.markets.length && !loading && <p className="text-sm text-slate-500">Cadastre os supermercados para começar a cotar.</p>}
    </div>}

  </section>
}

type CardDraft = Omit<RetailCard, 'markets' | 'package_net_value' | 'kcal_per_package' | 'carbs_g' | 'protein_g' | 'fat_g' | 'price_avg'> & {
  package_net_value: string; kcal_per_package: string; carbs_g: string; protein_g: string; fat_g: string; price_avg: string
}
function CardForm({ card, ingredient, ingredients, busy, onSave }: { card?: RetailCard; ingredient?: GroceryIngredient | null; ingredients: RetailSnapshot['ingredients']; busy: boolean; onSave: (payload: Record<string, unknown>) => Promise<void> }) {
  const [form, setForm] = useState<CardDraft>(() => card ? { ...card, package_net_value: String(card.package_net_value), kcal_per_package: String(card.kcal_per_package), carbs_g: String(card.carbs_g), protein_g: String(card.protein_g), fat_g: String(card.fat_g), price_avg: String(card.price_avg) } : {
    id: `produto-${crypto.randomUUID()}`, name: ingredient?.name || '', category: ingredient?.group || '', image_url: '', package_display: '', package_net_value: ingredient ? (ingredient.unit === 'un' ? '1' : '1000') : '', package_unit: ingredient?.unit === 'L' ? 'ml' : ingredient?.unit === 'un' ? 'un' : 'g', kcal_per_package: '', carbs_g: '0', protein_g: '0', fat_g: '0', price_avg: ingredient?.price_avg ? String(ingredient.price_avg) : '', linked_ingredient_slug: ingredient?.slug || null, clinical_tags: [], active: true,
  })
  const numericFields = ['package_net_value', 'kcal_per_package', 'carbs_g', 'protein_g', 'fat_g', 'price_avg'] as const
  async function submit(e: FormEvent) {
    e.preventDefault()
    const payload: Record<string, unknown> = { ...form }
    delete payload.markets
    numericFields.forEach(key => { payload[key] = number(form[key]) })
    await onSave(payload)
  }
  return <form onSubmit={e => void submit(e)} className="space-y-4">
    <fieldset disabled={busy} className="grid gap-4 md:grid-cols-2">
      <Field label="Nome do produto"><input required maxLength={200} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} className={inputClass} placeholder="Manteiga sem sal" /></Field>
      <Field label="Categoria / corredor"><input required maxLength={100} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} className={inputClass} list="retail-categories" placeholder="Laticínios & Ovos" /><datalist id="retail-categories">{['Hortifruti & Feira', 'Laticínios & Ovos', 'Carnes & Aves', 'Cereais & Grãos', 'Mercearia'].map(c => <option key={c}>{c}</option>)}</datalist></Field>
      <Field label="URL HTTPS da imagem ilustrativa"><input required type="url" pattern="https://.*" value={form.image_url} onChange={e => setForm({ ...form, image_url: e.target.value })} className={inputClass} placeholder="https://..." /></Field><div className="flex items-center gap-3"><Photo url={form.image_url} name={form.name || 'Prévia do produto'} size={96} /><span className="text-xs text-slate-500">Prévia da imagem que aparecerá no app. Use uma URL pública acessível.</span></div>
      <Field label="Como é vendido"><input required maxLength={100} value={form.package_display} onChange={e => setForm({ ...form, package_display: e.target.value })} className={inputClass} placeholder="Pote 200g / Bandeja 12 un" /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label="Conteúdo da embalagem"><input required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" value={form.package_net_value} onChange={e => setForm({ ...form, package_net_value: e.target.value })} className={inputClass} placeholder="200" /></Field><Field label="Unidade do conteúdo"><select className={inputClass} value={form.package_unit} onChange={e => setForm({ ...form, package_unit: e.target.value as CardDraft['package_unit'], linked_ingredient_slug: null })}><option value="g">Gramas (g)</option><option value="ml">Mililitros (ml)</option><option value="un">Unidades (un)</option></select></Field></div>
      <Field label="Preço de referência da embalagem (R$)"><input required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" className={inputClass} value={form.price_avg} onChange={e => setForm({ ...form, price_avg: e.target.value })} placeholder="12,90" /></Field>
      <Field label="Ingrediente correspondente na despensa (opcional)"><select className={inputClass} value={form.linked_ingredient_slug || ''} onChange={e => setForm({ ...form, linked_ingredient_slug: e.target.value || null })}><option value="">Sem vínculo com a despensa</option>{ingredients.filter(i => i.unit === ({ g: 'kg', ml: 'L', un: 'un' }[form.package_unit])).map(i => <option key={i.slug} value={i.slug}>{i.name}</option>)}</select></Field>
    </fieldset>
    <fieldset disabled={busy} className="rounded-xl border border-slate-200 p-4"><legend className="px-1 text-sm font-bold">Informação nutricional da embalagem inteira</legend><p className="mb-3 text-xs text-slate-600">Informe o total da embalagem, conforme o rótulo ou fonte revisada. Se o rótulo informa por porção, multiplique pelo número de porções.</p><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{([['kcal_per_package', 'Calorias (kcal)'], ['carbs_g', 'Carboidratos (g)'], ['protein_g', 'Proteínas (g)'], ['fat_g', 'Gorduras (g)']] as const).map(([key, label]) => <Field key={key} label={label}><input required inputMode="decimal" pattern="[0-9]+([.,][0-9]{1,2})?" className={inputClass} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })} /></Field>)}</div></fieldset>
    <fieldset disabled={busy} className="space-y-2"><legend className="mb-2 text-sm font-bold">Revisão clínica</legend><p className="text-xs text-slate-600">Marque somente após revisão nutricional. Estas opções controlam a visibilidade nas vitrines filtradas por condição.</p>{([['isDiabetesSafe', 'Revisado para diabetes'], ['isHypertensionSafe', 'Revisado para hipertensão']] as const).map(([tag, label]) => <label key={tag} className="mr-5 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.clinical_tags.includes(tag)} onChange={e => setForm({ ...form, clinical_tags: e.target.checked ? [...form.clinical_tags, tag] : form.clinical_tags.filter(t => t !== tag) })} />{label}</label>)}</fieldset>
    <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={form.active} disabled={busy} onChange={e => setForm({ ...form, active: e.target.checked })} />Disponível no catálogo e para novos packs</label>
    <p className="text-xs text-slate-500">Para outra embalagem do mesmo alimento, crie um novo produto. O preço de referência é independente dos preços pesquisados por mercado.</p>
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


function IngredientMarkets({ item, catalog, edition, busy, save, onCatalog }: {
  item: GroceryIngredient; catalog: RetailSnapshot; edition: EditionSnapshot | null; busy: boolean; save: Save; onCatalog: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [selected, setSelected] = useState<{ card: RetailCard; market: RetailMarket } | null>(null)
  const cards = catalog.cards.filter(c => c.linked_ingredient_slug === item.slug && c.active)
  const markets = catalog.markets.filter(m => m.active)
  const quotes = edition?.quotes.filter(q => cards.some(c => c.id === q.card_id) && markets.some(m => m.id === q.market_id)) || []
  const confirmed = quotes.filter(q => q.confirmed).length
  const missing = cards.length * markets.length - quotes.length
  const quote = selected ? quotes.find(q => q.card_id === selected.card.id && q.market_id === selected.market.id) : undefined
  return <div className="mt-3 border-t border-slate-100 pt-3">
    <button type="button" className={buttonClass + ' w-full'} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Editar preços por supermercado</button>
    <p className="mt-2 text-xs text-slate-500">{!edition ? 'Selecione uma edição para pesquisar preços.' : !cards.length ? 'Sem embalagem vinculada' : `${confirmed} preço(s) conferido(s) • ${quotes.length - confirmed} a conferir • ${missing} sem pesquisa`}</p>
    {expanded && <div className="mt-3 space-y-3">
      <p className="text-xs text-slate-600">O preço de referência acima é separado das ofertas pesquisadas por mercado.</p>
      {!cards.length && <p className="text-sm text-amber-800">Cadastre uma embalagem e vincule este ingrediente para cotar e usar nos packs.</p>}
      <button className={buttonClass} onClick={onCatalog}>Gerenciar embalagens deste ingrediente</button>
      {!markets.length && <p className="text-sm text-amber-800">Cadastre um supermercado ativo na aba Supermercados.</p>}
      {cards.map(card => <div key={card.id} className="space-y-2 rounded-xl bg-slate-50 p-3">
        <p className="text-sm font-semibold">{card.name} • {card.package_display}</p>
        {markets.map(market => {
          const price = quotes.find(q => q.card_id === card.id && q.market_id === market.id)
          const normalized = price ? ingredientUnitPrice(price.price, card) : null
          return <button key={market.id} disabled={busy || !edition} className={buttonClass + ' w-full flex-col items-start bg-white text-left'} onClick={() => setSelected({ card, market })}>
            <span>{market.name} • {price ? money(price.price) : 'Registrar preço'}</span>
            {price && <span className="text-xs font-normal">{price.confirmed ? 'Conferido' : 'A conferir'} • {new Date(price.researched_at).toLocaleDateString('pt-BR')}{normalized !== null ? ` • ${money(normalized)}/${card.package_unit === 'g' ? 'kg' : card.package_unit === 'ml' ? 'L' : 'un'}` : ''}</span>}
          </button>
        })}
      </div>)}
    </div>}
    {selected && edition && <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true" aria-label={`Preço de ${selected.card.name} em ${selected.market.name}`} onKeyDown={e => { if (e.key === 'Escape' && !busy) setSelected(null) }}>
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white">
        <ResearchForm key={`${edition.edition.id}:${selected.card.id}:${selected.market.id}`} card={selected.card} market={selected.market} quote={quote} busy={busy} save={save} onClose={() => setSelected(null)} />
      </div>
    </div>}
  </div>
}
