'use client'

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  DollarSign,
  Download,
  Edit2,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShoppingBag,
  Trash2,
  Upload,
  Users,
  X
} from 'lucide-react'

import type {
  GroceryIngredient,
  GroceryIngredientPayload,
  GrocerySaleUnit,
  GrocerySource,
  GroceryUnit
} from '@/lib/gateway'

import { exportGroceryCsv } from '@/lib/grocery-csv'

/** Formata em Real no padrão pt-BR (vírgula decimal), ex.: R$ 7,50. */
const fmtBRL = (value: number) => `R$ ${value.toFixed(2).replace('.', ',')}`

/** Formata a quantidade da embalagem sem forçar casas decimais: 300, 1,5. */
const trimNumber = (value: number) => String(value).replace('.', ',')

const UNIT_LABEL: Record<GroceryUnit, string> = { kg: 'por kg', L: 'por litro', un: 'por unidade' }

const SALE_UNIT_LABEL: Record<GrocerySaleUnit, string> = {
  kg: 'kg', g: 'g', L: 'L', ml: 'ml', un: 'un', dz: 'dúzia',
}

const SOURCE_META: Record<GrocerySource, { label: string; className: string; hint: string }> = {
  manual: {
    label: 'Manual',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    hint: 'Preço digitado por você. Prioridade máxima: não é sobrescrito por atualização automática nem pela comunidade.',
  },
  community: {
    label: 'Comunidade',
    className: 'bg-sky-50 text-sky-700 border-sky-200/80',
    hint: 'Média dos preços enviados pelos usuários do app. Precisa de no mínimo 5 contribuições para virar preço. Perde para o Manual.',
  },
  estimated: {
    label: 'Automático',
    className: 'bg-violet-50 text-violet-700 border-violet-200/80',
    hint: 'Estimativa do sistema: IPCA + cotações públicas (CEAGESP/PROCON). É um chute informado, não preço de prateleira — confira antes de usar.',
  },
  unavailable: {
    label: 'Pendente',
    className: 'bg-slate-100 text-slate-500 border-slate-200',
    hint: 'Sem preço: nenhuma das três fontes tem valor válido. Toque em "Definir preço" para colar o valor da prateleira.',
  },
}

type FilterKey = 'all' | 'missing' | 'manual' | 'community' | 'estimated' | 'inactive'

const EMPTY_FORM = {
  name: '',
  unit: 'kg' as GroceryUnit,
  aliases: '',
  grams_per_unit: '',
  minimum: '',
  step: '',
  group: '',
}

export type IngredientCatalogActions = {
  edit: (item: GroceryIngredient) => void
  price: (item: GroceryIngredient) => void
  create: () => void
  import: () => void
  export: () => void
  reload: () => void
}
export type IngredientCatalogView = {
  items: GroceryIngredient[]; loading: boolean; error: string | null; actions: IngredientCatalogActions
}
export default function GroceryPriceManager({ renderMarketEditor, renderCatalog }: {
  renderMarketEditor?: (item: GroceryIngredient) => ReactNode
  renderCatalog?: (view: IngredientCatalogView) => ReactNode
}) {
  const [importMode, setImportMode] = useState<'prices' | 'metadata'>('prices')
  const [items, setItems] = useState<GroceryIngredient[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<FilterKey>('all')
  const [notice, setNotice] = useState<string | null>(null)

  // Modal de preço manual
  const [priceItem, setPriceItem] = useState<GroceryIngredient | null>(null)
  const [priceInput, setPriceInput] = useState('')
  const [savingPrice, setSavingPrice] = useState(false)
  // Modo embalagem: preço informado como o item é vendido (ex.: R$ 12,90 / 300 g)
  const [saleMode, setSaleMode] = useState(false)
  const [saleSize, setSaleSize] = useState('')
  const [saleUnit, setSaleUnit] = useState<GrocerySaleUnit>('g')

  // Modal de ficha do ingrediente (criação e edição)
  const [formOpen, setFormOpen] = useState(false)
  const [formItem, setFormItem] = useState<GroceryIngredient | null>(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [formActive, setFormActive] = useState(true)
  const [savingForm, setSavingForm] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  // Exclusão
  const [deleteItem, setDeleteItem] = useState<GroceryIngredient | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Importação em lote
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<string | null>(null)
  const [importError, setImportError] = useState<string | null>(null)

  const fetchItems = async () => {
    setLoading(true)
    setError(null)
    try {
      const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
      const res = await fetch('/api/admin/grocery-prices', {
        headers: { Authorization: token ? `Bearer ${token}` : '' },
      })
      if (!res.ok) throw new Error(`Erro ${res.status}: falha ao carregar alimentos`)
      const data = await res.json()
      if (data.success && Array.isArray(data.data)) {
        setItems(data.data)
      } else {
        throw new Error('O servidor não retornou um catálogo válido.')
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Falha na conexão com o servidor')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => { void fetchItems() }, 0)
    return () => clearTimeout(timer)
  }, [])

  const flash = (message: string) => {
    setNotice(message)
    setTimeout(() => setNotice(null), 6000)
  }

  const authHeaders = () => {
    const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
    return { Authorization: token ? `Bearer ${token}` : '' }
  }

  /** Abre o modal de preço já com a embalagem registrada, quando houver. */
  const openPriceModal = (item: GroceryIngredient) => {
    setPriceItem(item)
    // No modo embalagem o campo principal recebe o preço do pacote; sem modo,
    // o preço normalizado, como sempre.
    setPriceInput(item.sale_price
      ? item.sale_price.toFixed(2).replace('.', ',')
      : item.price_avg ? item.price_avg.toFixed(2).replace('.', ',') : '')
    const hasPack = Boolean(item.sale_unit && item.sale_size)
    setSaleMode(hasPack)
    setSaleSize(hasPack && item.sale_size ? String(item.sale_size).replace('.', ',') : '')
    setSaleUnit(item.sale_unit ?? saleOptionsFor(item.unit)[0])
  }

  const closePriceModal = () => {
    setPriceItem(null)
    setPriceInput('')
    setSaleMode(false)
    setSaleSize('')
  }

  /**
   * Converte a embalagem para a unidade canônica do item, igual ao backend:
   * g e ml são frações de kg e L; dz equivale a 12 unidades. A unidade já
   * chega restrita às opções da dimensão certa pelo select.
   */
  const saleFactor = (size: number, unit: GrocerySaleUnit): number => {
    if (unit === 'g' || unit === 'ml') return size / 1000
    if (unit === 'dz') return size * 12
    return size
  }

  /** Unidades de venda que fazem sentido para a unidade canônica do item. */
  const saleOptionsFor = (canonical: GroceryUnit): GrocerySaleUnit[] =>
    canonical === 'kg' ? ['g', 'kg'] : canonical === 'L' ? ['ml', 'L'] : ['un', 'dz']

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!priceItem) return

    const normalized = priceInput.trim().replace(',', '.')
    const priceNum = Number(normalized)
    if (!/^\d+(\.\d{1,2})?$/.test(normalized) || !Number.isFinite(priceNum) || priceNum <= 0 || priceNum > 99999999.99) {
      alert('Informe um valor válido em Reais maior que zero.')
      return
    }

    let sale: { sale_price: number; sale_size: number; sale_unit: GrocerySaleUnit } | null = null
    let price = priceNum
    if (saleMode) {
      const sizeRaw = saleSize.trim().replace(',', '.')
      const sizeNum = Number(sizeRaw)
      if (!/^\d+(\.\d{1,3})?$/.test(sizeRaw) || !Number.isFinite(sizeNum) || sizeNum <= 0) {
        alert('Informe o tamanho da embalagem maior que zero.')
        return
      }
      const factor = saleFactor(sizeNum, saleUnit)
      price = Number((priceNum / factor).toFixed(2))
      if (!Number.isFinite(price) || price <= 0 || price > 99999999.99) {
        alert('Esse preço por embalagem converte para um valor fora do intervalo aceito.')
        return
      }
      sale = { sale_price: priceNum, sale_size: sizeNum, sale_unit: saleUnit }
    }

    setSavingPrice(true)
    try {
      const res = await fetch(`/api/admin/grocery-prices`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ slug: priceItem.slug, price, ...(sale ? sale : {}) }),
      })
      const result = await res.json()
      if (!res.ok || !result.success) {
        throw new Error(result.message || `Erro ${res.status}: falha ao atualizar preço`)
      }
      flash(sale
        ? `Preço de "${priceItem.name}" salvo: ${fmtBRL(sale.sale_price)} por ${sale.sale_size} ${SALE_UNIT_LABEL[sale.sale_unit]} (≈ ${fmtBRL(price)}/${priceItem.unit}).`
        : `Preço de "${priceItem.name}" salvo com sucesso!`)
      closePriceModal()
      await fetchItems()
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao salvar preço')
    } finally {
      setSavingPrice(false)
    }
  }

  const openCreate = () => {
    setFormItem(null)
    setForm(EMPTY_FORM)
    setFormActive(true)
    setFormError(null)
    setFormOpen(true)
  }

  const openEdit = (item: GroceryIngredient) => {
    setFormItem(item)
    setForm({
      name: item.name,
      unit: item.unit,
      aliases: '',
      grams_per_unit: item.grams_per_unit == null ? '' : String(item.grams_per_unit),
      minimum: String(item.minimum ?? 50),
      step: String(item.step ?? 1),
      group: item.group,
    })
    setFormActive(item.active)
    setFormError(null)
    setFormOpen(true)
  }

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingForm(true)
    setFormError(null)
    try {
      const payload: GroceryIngredientPayload = {
        group: form.group.trim() || undefined,
      }
      if (form.minimum) payload.minimum = Number(form.minimum)
      if (form.step) payload.step = Number(form.step)
      if (form.grams_per_unit) payload.grams_per_unit = Number(form.grams_per_unit)
      if (!formItem) {
        payload.name = form.name.trim()
        payload.unit = form.unit
        if (form.aliases.trim()) {
          payload.aliases = form.aliases.split(',').map((a) => a.trim()).filter(Boolean)
        }
      } else {
        if (form.name.trim() !== formItem.name) payload.name = form.name.trim()
        if (form.unit !== formItem.unit) payload.unit = form.unit
        payload.active = formActive
      }

      const res = await fetch(
        formItem ? `/api/admin/grocery-ingredients/${encodeURIComponent(formItem.slug)}` : '/api/admin/grocery-ingredients',
        {
          method: formItem ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders() },
          body: JSON.stringify(payload),
        }
      )
      const result = await res.json()
      if (!res.ok || !result.success) {
        throw new Error(result.message || 'Não foi possível salvar o ingrediente.')
      }
      flash(formItem ? `"${result.item.name}" atualizado.` : `"${result.item.name}" adicionado ao catálogo.`)
      if (Array.isArray(result.item.avisos) && result.item.avisos.length > 0) {
        flash(result.item.avisos.join(' '))
      }
      setFormOpen(false)
      await fetchItems()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'Erro ao salvar ingrediente')
    } finally {
      setSavingForm(false)
    }
  }

  const handleToggleActive = async (item: GroceryIngredient) => {
    try {
      const res = await fetch(`/api/admin/grocery-ingredients/${encodeURIComponent(item.slug)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ active: !item.active }),
      })
      const result = await res.json()
      if (!res.ok || !result.success) throw new Error(result.message || 'Falha ao mudar a situação.')
      flash(item.active ? `"${item.name}" desativado.` : `"${item.name}" reativado.`)
      await fetchItems()
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao mudar a situação')
    }
  }

  const handleDelete = async () => {
    if (!deleteItem) return
    setDeleting(true)
    setDeleteError(null)
    try {
      const res = await fetch(`/api/admin/grocery-ingredients/${encodeURIComponent(deleteItem.slug)}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      const result = await res.json()
      if (!res.ok || !result.success) {
        throw new Error(result.message || 'Não foi possível excluir.')
      }
      flash(`"${deleteItem.name}" excluído do catálogo.`)
      setDeleteItem(null)
      await fetchItems()
    } catch (err: unknown) {
      setDeleteError(err instanceof Error ? err.message : 'Erro ao excluir')
    } finally {
      setDeleting(false)
    }
  }

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault()
    const content = importText.trim()
    if (!content) {
      setImportError('Cole as linhas ou escolha um arquivo CSV.')
      return
    }
    setImporting(true)
    setImportError(null)
    setImportResult(null)
    try {
      const contentType = content.startsWith('[') ? 'application/json' : 'text/csv'
      const res = await fetch(importMode === 'metadata' ? '/api/admin/grocery-ingredients/import' : '/api/admin/grocery-prices/import', {
        method: 'POST',
        headers: { 'Content-Type': contentType, ...authHeaders() },
        body: content,
      })
      const result = await res.json()
      if (!res.ok || !result.success) {
        throw new Error(result.message || 'Falha ao importar.')
      }
      const problemas: string[] = Array.isArray(result.detalhes)
        ? result.detalhes.slice(0, 5).map((d: Record<string, unknown>) => String(d.erro || d.food_name || 'linha inválida'))
        : []
      setImportResult(
        `${result.importados} item(ns) importado(s), ${result.erros} recusado(s).` +
          (problemas.length ? ` Motivos: ${problemas.join(' | ')}` : '')
      )
      setImportText('')
      await fetchItems()
    } catch (err: unknown) {
      setImportError(err instanceof Error ? err.message : 'Erro ao importar')
    } finally {
      setImporting(false)
    }
  }

  const stats = useMemo(() => {
    const active = items.filter((i) => i.active)
    const missing = active.filter((i) => i.needs_manual).length
    const manual = active.filter((i) => i.source === 'manual').length
    const community = active.filter((i) => i.source === 'community').length
    const estimated = active.filter((i) => i.source === 'estimated').length
    const inactive = items.filter((i) => !i.active).length
    return { total: active.length, missing, manual, community, estimated, inactive }
  }, [items])

  const visibleItems = useMemo(() => {
    const term = search.trim().toLowerCase()
    const filtered = items.filter((item) => {
      const matchesSearch =
        !term ||
        item.name.toLowerCase().includes(term) ||
        item.slug.includes(term) ||
        item.group.toLowerCase().includes(term)
      if (!matchesSearch) return false
      if (filter === 'inactive') return !item.active
      if (!item.active) return false
      if (filter === 'missing') return item.needs_manual
      if (filter === 'manual') return item.source === 'manual'
      if (filter === 'community') return item.source === 'community'
      if (filter === 'estimated') return item.source === 'estimated'
      return true
    })
    // Pendentes primeiro, depois ordem alfabética: é o que o operador corrige.
    return [...filtered].sort((a, b) => {
      if (a.needs_manual !== b.needs_manual) return a.needs_manual ? -1 : 1
      return a.name.localeCompare(b.name, 'pt-BR')
    })
  }, [items, search, filter])

  const filterButton = (key: FilterKey, label: string, count: number, tone: string) => (
    <button
      onClick={() => setFilter(key)}
      className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
        filter === key ? tone : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
      }`}
    >
      {label} ({count})
    </button>
  )

  return (
    <div className="space-y-6">
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900 shadow-sm">
          <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {renderCatalog ? renderCatalog({ items, loading, error, actions: {
        edit: openEdit, price: openPriceModal, create: openCreate,
        import: () => { setImportOpen(true); setImportResult(null); setImportError(null) }, export: () => {
          const url = URL.createObjectURL(new Blob([exportGroceryCsv(items)], { type: 'text/csv;charset=utf-8' }))
          const link = document.createElement('a'); link.href = url; link.download = 'ingredientes.csv'; link.click(); URL.revokeObjectURL(url)
        },
        reload: () => { void fetchItems() },
      } }) : <>
      {/* Cards de métricas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Ativos</span>
            <ShoppingBag size={16} className="text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.total}</p>
        </div>
        <div className={`rounded-2xl border p-4 shadow-sm ${stats.missing > 0 ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200/80 bg-white'}`}>
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">Sem preço</span>
            <AlertTriangle size={16} className={stats.missing > 0 ? 'text-amber-600' : 'text-slate-400'} />
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-950">{stats.missing}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Manual</span>
            <DollarSign size={16} className="text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.manual}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Comunidade</span>
            <Users size={16} className="text-sky-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.community}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Automático</span>
            <RefreshCw size={16} className="text-violet-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.estimated}</p>
          <p className="mt-1 text-[11px] text-slate-500">IPCA + cotações públicas</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Inativos</span>
            <Power size={16} className="text-slate-400" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{stats.inactive}</p>
        </div>
      </div>

      {/* Busca, filtros e ações */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm xl:flex-row xl:items-center">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por alimento, slug ou grupo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 transition focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {filterButton('all', 'Todos', stats.total, 'bg-[#00A884] text-white')}
          {filterButton('missing', 'Sem preço', stats.missing, 'bg-amber-600 text-white')}
          {filterButton('manual', 'Manual', stats.manual, 'bg-emerald-600 text-white')}
          {filterButton('community', 'Comunidade', stats.community, 'bg-sky-600 text-white')}
          {filterButton('estimated', 'Automático', stats.estimated, 'bg-violet-600 text-white')}
          {filterButton('inactive', 'Inativos', stats.inactive, 'bg-slate-700 text-white')}
          <button
            onClick={() => { void fetchItems() }}
            disabled={loading}
            title="Recarregar lista"
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button disabled={loading || !items.length} onClick={() => {
            const url = URL.createObjectURL(new Blob([exportGroceryCsv(items)], { type: 'text/csv;charset=utf-8' }))
            const link = document.createElement('a')
            link.href = url
            link.download = 'ingredientes.csv'
            link.click()
            URL.revokeObjectURL(url)
          }} className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold">
            <Download size={14} /> Exportar CSV
          </button>
          <button
            onClick={() => { setImportOpen(true); setImportResult(null); setImportError(null) }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <Upload size={14} />
            Importar lote
          </button>
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-xl bg-[#00A884] px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#008f70]"
          >
            <Plus size={14} />
            Adicionar alimento
          </button>
        </div>
      </div>

      {/* Lista em cards: nada de rolagem horizontal */}
      {loading ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-8 text-center">
          <RefreshCw size={32} className="animate-spin text-[#00A884]" />
          <p className="mt-3 text-sm font-semibold text-slate-700">Carregando catálogo de alimentos...</p>
        </div>
      ) : error ? (
        <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-8 text-center">
          <AlertTriangle size={32} className="text-red-500" />
          <p className="mt-3 text-sm font-bold text-red-900">Falha ao carregar catálogo</p>
          <p className="mt-1 text-xs text-slate-500">{error}</p>
          <button
            onClick={() => { void fetchItems() }}
            className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
          >
            Tentar novamente
          </button>
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-slate-200/80 bg-white p-8 text-center">
          <ShoppingBag size={32} className="text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-slate-700">Nenhum alimento encontrado</p>
          <p className="mt-1 text-xs text-slate-400">Verifique a busca ou o filtro selecionado.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {visibleItems.map((item) => {
            const hasPrice = item.price_avg !== null && item.price_avg > 0
            const min = item.price_min
            const max = item.price_max
            const avg = item.price_avg
            const hasRange = min !== null && max !== null && avg !== null && min > 0 && max > 0
            const sameValue = hasRange && min === max
            const avgPct = hasRange && max > min
              ? Math.min(100, Math.max(0, ((avg - min) / (max - min)) * 100))
              : 50
            const source = SOURCE_META[item.source] || SOURCE_META.unavailable
            return (
              <article
                key={item.slug}
                className={`flex flex-col rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:shadow-md ${item.active ? '' : 'opacity-60'}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-bold text-slate-900">{item.name}</h3>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">{item.group || 'Sem grupo'} · {item.slug}</p>
                  </div>
                  <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold uppercase text-slate-600">
                    {item.unit}
                  </span>
                </div>

                <div className="mt-3">
                  {hasPrice ? (
                    <>
                      {item.sale_price && item.sale_size && item.sale_unit ? (
                        <>
                          <p className="text-xl font-bold tabular-nums text-slate-900">
                            {fmtBRL(item.sale_price)}
                            <span className="ml-1 text-[11px] font-semibold text-slate-400">
                              / {trimNumber(item.sale_size)} {SALE_UNIT_LABEL[item.sale_unit]}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[11px] tabular-nums text-slate-500">
                            ≈ {fmtBRL(avg as number)} {UNIT_LABEL[item.unit]}
                          </p>
                        </>
                      ) : (
                        <p className="text-xl font-bold tabular-nums text-slate-900">
                          {fmtBRL(avg as number)}
                          <span className="ml-1 text-[11px] font-semibold text-slate-400">{UNIT_LABEL[item.unit]}</span>
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="text-sm font-semibold text-amber-700">Sem preço definido</p>
                  )}
                  {hasRange && !sameValue && (
                    <div className="relative mt-2 h-1.5 w-full rounded-full bg-slate-200">
                      <span
                        className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00A884] ring-2 ring-white"
                        style={{ left: `${avgPct}%` }}
                        title={`Média: ${fmtBRL(avg as number)}`}
                      />
                    </div>
                  )}
                  {hasRange && (
                    <p className="mt-1 text-[11px] tabular-nums text-slate-500">
                      {sameValue ? 'valor fixo' : `${fmtBRL(min as number)} – ${fmtBRL(max as number)}`}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${source.className}`}
                    title={source.hint}
                  >
                    {source.label}
                  </span>
                  {!item.active && (
                    <span className="rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                      Inativo
                    </span>
                  )}
                  {item.contributors > 0 && (
                    <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-700">
                      {item.contributors} pessoas
                    </span>
                  )}
                  {item.updated_at && (
                    <span className="text-[10px] text-slate-400">
                      {new Date(item.updated_at).toLocaleDateString('pt-BR')}
                    </span>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-1.5 border-t border-slate-100 pt-3">
                  <button
                    onClick={() => openPriceModal(item)}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:border-[#00A884] hover:bg-emerald-50 hover:text-[#007A60]"
                  >
                    <DollarSign size={12} />
                    Preço
                  </button>
                  <button
                    onClick={() => openEdit(item)}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Edit2 size={12} />
                    Ficha
                  </button>
                  <button
                    onClick={() => { void handleToggleActive(item) }}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <Power size={12} />
                    {item.active ? 'Desativar' : 'Ativar'}
                  </button>
                  <button
                    onClick={() => { setDeleteItem(item); setDeleteError(null) }}
                    disabled={item.contributions_total > 0}
                    title={item.contributions_total > 0
                      ? `Bloqueado: ${item.contributions_total} contribuição(ões) de usuários. Desative em vez de excluir.`
                      : 'Excluir definitivamente'}
                    className="flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-[11px] font-semibold text-red-600 transition hover:border-red-200 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Trash2 size={12} />
                    Excluir
                  </button>
                </div>
                {renderMarketEditor?.(item)}
              </article>
            )
          })}
        </div>
      )}

      </>}

      {/* Modal de preço manual */}
      {priceItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-950">Definir Preço Manual</h3>
                <p className="mt-0.5 text-xs text-slate-500">{priceItem.name}</p>
              </div>
              <button onClick={closePriceModal} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePrice} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  {saleMode ? `Preço da embalagem (R$)` : `Preço de referência (${UNIT_LABEL[priceItem.unit]})`}
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">R$</span>
                  <input
                    type="text"
                    required
                    placeholder="Ex: 8,50"
                    value={priceInput}
                    onChange={(e) => setPriceInput(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm font-semibold text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                    autoFocus
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {saleMode
                    ? 'O valor é o preço da embalagem; o sistema grava o equivalente normalizado e guarda o que você digitou.'
                    : <>O valor vale para 1 {priceItem.unit} de {priceItem.name} e substitui a estimativa automática.
                      Atualizações de referência não sobrescrevem preço manual.</>}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={saleMode}
                    onChange={(e) => {
                      setSaleMode(e.target.checked)
                      if (e.target.checked && !saleUnit) setSaleUnit(saleOptionsFor(priceItem.unit)[0])
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-[#00A884] focus:ring-[#00A884]"
                  />
                  <span className="text-xs font-semibold text-slate-700">Informar como o item é vendido (embalagem)</span>
                </label>

                {saleMode && (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">Tamanho da embalagem</label>
                      <input
                        type="text"
                        required
                        placeholder={priceItem.unit === 'un' ? 'Ex: 1' : 'Ex: 300'}
                        value={saleSize}
                        onChange={(e) => setSaleSize(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm font-semibold text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600">Unidade</label>
                      <select
                        value={saleUnit}
                        onChange={(e) => setSaleUnit(e.target.value as GrocerySaleUnit)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-sm font-semibold text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                      >
                        {saleOptionsFor(priceItem.unit).map((u) => (
                          <option key={u} value={u}>{SALE_UNIT_LABEL[u]}</option>
                        ))}
                      </select>
                    </div>
                    {saleSize && (
                      <p className="col-span-2 text-[11px] text-slate-500">
                        Será gravado ≈ {fmtBRL(Number(priceInput.replace(',', '.')) / saleFactor(Number(saleSize.replace(',', '.')) || 1, saleUnit))}/{priceItem.unit}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
                <button type="button" onClick={closePriceModal} disabled={savingPrice}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Cancelar
                </button>
                <button type="submit" disabled={savingPrice}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A884] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#008f70] disabled:opacity-50">
                  {savingPrice ? (<><RefreshCw size={14} className="animate-spin" /> Salvando...</>) : 'Salvar Preço'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de ficha do ingrediente (criar / editar) */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-950">
                  {formItem ? 'Editar alimento' : 'Adicionar alimento'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {formItem ? formItem.slug : 'Entra na lista de compras e no catálogo do app'}
                </p>
              </div>
              <button onClick={() => setFormOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nome</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                  placeholder="Ex: Iogurte de Coco"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Unidade</label>
                  <select
                    value={form.unit}
                    onChange={(e) => setForm({ ...form, unit: e.target.value as GroceryUnit })}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                  >
                    <option value="kg">Quilograma (kg)</option>
                    <option value="L">Litro (L)</option>
                    <option value="un">Unidade (un)</option>
                  </select>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Como o preço é referenciado: <b>kg</b> = pesado, <b>L</b> = líquido, <b>un</b> = peça (1 ovo, 1 pão).
                  </p>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Grupo</label>
                  <input
                    type="text"
                    value={form.group}
                    onChange={(e) => setForm({ ...form, group: e.target.value })}
                    className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                    placeholder="Ex: padaria"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    Agrupa variantes do mesmo alimento (ex.: aveia) para o planejamento semanal não repetir o item.
                    É plano B: se o alimento já tiver categoria própria, esta não é usada.
                  </p>
                </div>
              </div>

              {(
                <>
                  {!formItem && <div>
                    <label className="block text-xs font-semibold text-slate-700">Sinônimos (separados por vírgula)</label>
                    <input
                      type="text"
                      value={form.aliases}
                      onChange={(e) => setForm({ ...form, aliases: e.target.value })}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                      placeholder="Ex: iogurte vegano, iogurte de coco natural"
                    />
                    <p className="mt-1 text-[11px] text-slate-400">
                      Ajudam a reconhecer o item nas contribuições dos usuários e em preços antigos.
                    </p>
                  </div>}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Passo de compra</label>
                      <input type="number" min="1" max="100000" step="1" value={form.step}
                        onChange={(e) => setForm({ ...form, step: e.target.value })}
                        placeholder={form.unit === 'kg' ? 'Ex: 50' : form.unit === 'L' ? 'Ex: 500' : 'Ex: 1'}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900" />
                      <p className="mt-1 text-[11px] text-slate-500">
                        De quanto em quanto a lista arredonda <b>para cima</b>. Em gramas para kg, mL para L, peças para un.
                        Ex.: passo 1000 = só compra de 1 em 1 kg. Prefira que a quantidade mínima seja múltipla do passo.
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Gramas por unidade</label>
                      <input
                        type="number" min="0.01" step="0.01"
                        value={form.grams_per_unit}
                        onChange={(e) => setForm({ ...form, grams_per_unit: e.target.value })}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                        placeholder="Ex: 170"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Só para itens em <b>un</b>: o peso de uma peça (ovo = 50, lata de atum = 170).
                        Sem isso o app não transforma as gramas da receita em quantas unidades comprar.
                      </p>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700">Quantidade mínima</label>
                      <input
                        type="number" min="0.01" step="0.01"
                        value={form.minimum}
                        onChange={(e) => setForm({ ...form, minimum: e.target.value })}
                        className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                        placeholder={form.unit === 'kg' ? 'Ex: 50 g' : form.unit === 'L' ? 'Ex: 500 mL' : 'Ex: 1 peça'}
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Piso da lista de compras: nunca fica abaixo disso, mesmo que a receita peça menos.
                        Mesma medida do passo (g, mL ou peça).
                      </p>
                    </div>
                  </div>
                </>
              )}

              {formItem && (
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={formActive}
                    onChange={(e) => setFormActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-[#00A884] focus:ring-[#00A884]"
                  />
                  Ativo na lista de compras e no app
                </label>
              )}

              {formError && (
                <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800">{formError}</p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
                <button type="button" onClick={() => setFormOpen(false)} disabled={savingForm}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Cancelar
                </button>
                <button type="submit" disabled={savingForm}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A884] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#008f70] disabled:opacity-50">
                  {savingForm ? (<><RefreshCw size={14} className="animate-spin" /> Salvando...</>) : (formItem ? 'Salvar alterações' : 'Adicionar')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de confirmação de exclusão */}
      {deleteItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-slate-950">Excluir alimento</h3>
            <p className="mt-2 text-sm text-slate-600">
              Vai remover <span className="font-bold text-slate-900">{deleteItem.name}</span> do catálogo e da lista de compras.
              Esta ação não pode ser desfeita.
            </p>
            {deleteError && (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                <p>{deleteError}</p>
                {deleteItem.active && <button
                  onClick={() => { setDeleteItem(null); void handleToggleActive(deleteItem) }}
                  className="mt-2 rounded-lg bg-amber-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-amber-700"
                >
                  Desativar em vez de excluir
                </button>}
              </div>
            )}
            <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button onClick={() => setDeleteItem(null)} disabled={deleting}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                Cancelar
              </button>
              <button onClick={() => { void handleDelete() }} disabled={deleting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-50">
                {deleting ? (<><RefreshCw size={14} className="animate-spin" /> Excluindo...</>) : 'Excluir'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de importação em lote */}
      {importOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-950">Importar em lote</h3>
                <p className="mt-0.5 text-xs text-slate-500">Escolha preços ou metadados do catálogo</p>
              </div>
              <button onClick={() => setImportOpen(false)} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleImport} className="mt-4 space-y-4">
              <label className="block text-xs font-semibold text-slate-700">Tipo de importação
                <select value={importMode} onChange={e => { setImportMode(e.target.value as 'prices' | 'metadata'); setImportResult(null); setImportError(null) }}
                  className="ml-2 rounded-lg border border-slate-200 p-2">
                  <option value="prices">Preços</option><option value="metadata">Metadados</option>
                </select>
              </label>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
                <p>CSV UTF-8 com vírgula ou ponto e vírgula, ou lista JSON. Até 5000 linhas e 1 MiB.</p>
                <p className="mt-1">Preços: slug,price ou food_name,price. Embalagem: sale_price,sale_size,sale_unit (os três juntos).</p>
                <p className="mt-1">Metadados: slug obrigatório; name,unit,active,minimum,step,grams_per_unit,group opcionais. aliases e food_ids aceitam listas JSON.</p>
                <p className="mt-1">O CSV exportado pode ser reimportado em Metadados; colunas de preço são ignoradas. Campos vazios são preservados. Uma linha inválida cancela todo o lote de metadados.</p>
                <p className="mt-1">Para importar preços, prepare um arquivo com as colunas de preços acima e use price para o preço canônico. A exportação mantém price_avg como referência e não transforma estimativas em preços manuais.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Cole as linhas ou escolha um arquivo CSV</label>
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  rows={8}
                  className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 font-mono text-xs text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
                  placeholder={importMode === 'metadata' ? 'slug;minimum;step\npao-frances;150;50' : 'slug,price\npao-frances,8.50\nfeijao-carioca,9.90'}
                />
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={async (e) => {
                    const file = e.target.files?.[0]
                    if (file) setImportText(await file.text())
                  }}
                  className="mt-2 block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
                />
              </div>

              {importResult && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">{importResult}</p>
              )}
              {importError && (
                <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-800">{importError}</p>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-2">
                <button type="button" onClick={() => setImportOpen(false)} disabled={importing}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
                  Fechar
                </button>
                <button type="submit" disabled={importing || !importText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A884] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#008f70] disabled:opacity-50">
                  {importing ? (<><RefreshCw size={14} className="animate-spin" /> Importando...</>) : 'Importar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
