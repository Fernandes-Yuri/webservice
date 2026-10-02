'use client'

import { useState, useEffect, useMemo } from 'react'
import {
  ShoppingBag,
  AlertTriangle,
  CheckCircle2,
  Search,
  RefreshCw,
  Edit2,
  DollarSign,
  TrendingUp,
  Tag,
  X
} from 'lucide-react'

import type { GroceryPriceItem as GroceryItem } from '@/lib/gateway'

/** Formata em Real no padrão pt-BR (vírgula decimal), ex.: R$ 7,50. */
const fmtBRL = (value: number) => `R$ ${value.toFixed(2).replace('.', ',')}`

export default function GroceryPriceManager() {
  const [items, setItems] = useState<GroceryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'all' | 'missing' | 'manual' | 'reference' | 'meli'>('all')

  // Estado do modal de edição manual
  const [editingItem, setEditingItem] = useState<GroceryItem | null>(null)
  const [priceInput, setPriceInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null)

  const fetchItems = async () => {
    setLoading(true)
    setError(null)
    try {
      const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
      const res = await fetch('/api/admin/grocery-prices', {
        headers: {
          Authorization: token ? `Bearer ${token}` : '',
        },
      })
      if (!res.ok) {
        throw new Error(`Erro ${res.status}: falha ao carregar alimentos`)
      }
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

  const handleSavePrice = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingItem) return

    const normalized = priceInput.trim().replace(',', '.')
    const priceNum = Number(normalized)
    if (!/^\d+(\.\d{1,2})?$/.test(normalized) || !Number.isFinite(priceNum) || priceNum <= 0 || priceNum > 99999999.99) {
      alert('Informe um valor válido em Reais maior que zero.')
      return
    }

    setSaving(true)
    try {
      const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
      const res = await fetch('/api/admin/grocery-prices', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: token ? `Bearer ${token}` : '',
        },
        body: JSON.stringify({
          food_name: editingItem.food_name,
          price: priceNum,
        }),
      })

      const result = await res.json()
      if (!res.ok || !result.success || !result.data?.success) {
        throw new Error(`Erro ${res.status}: falha ao atualizar preço`)
      }

      setSaveSuccess(`Preço de "${editingItem.food_name}" salvo com sucesso!`)
      setTimeout(() => setSaveSuccess(null), 4000)

      // Atualiza na lista local
      setItems((prev) =>
        prev.map((it) =>
          it.food_name === editingItem.food_name
            ? {
                ...it,
                price_avg: priceNum,
                price_min: priceNum,
                price_max: priceNum,
                source: 'manual',
                needs_manual: false,
                updated_at: new Date().toISOString(),
              }
            : it
        )
      )
      setEditingItem(null)
      setPriceInput('')
      await fetchItems()
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Erro ao salvar preço')
    } finally {
      setSaving(false)
    }
  }

  const stats = useMemo(() => {
    const total = items.length
    const missing = items.filter((i) => i.needs_manual || i.price_avg === null).length
    const manual = items.filter((i) => i.source === 'manual').length
    const reference = items.filter(
      (i) => (i.source === 'referencia_nacional' || (i.source !== 'manual' && i.source !== 'meli')) && i.price_avg !== null
    ).length
    const meli = items.filter((i) => i.source === 'meli' && i.price_avg !== null).length
    return { total, missing, manual, reference, meli }
  }, [items])

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesSearch =
        item.food_name.toLowerCase().includes(search.toLowerCase()) ||
        item.search_term.toLowerCase().includes(search.toLowerCase())

      if (!matchesSearch) return false

      if (filter === 'missing') return item.needs_manual || item.price_avg === null
      if (filter === 'manual') return item.source === 'manual'
      if (filter === 'reference') {
        return (item.source === 'referencia_nacional' || (item.source !== 'manual' && item.source !== 'meli')) && item.price_avg !== null
      }
      if (filter === 'meli') return item.source === 'meli' && item.price_avg !== null
      return true
    })
  }, [items, search, filter])

  return (
    <div className="space-y-6">
      {/* Mensagem de sucesso */}
      {saveSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-900 shadow-sm animate-fade-in">
          <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
          <span>{saveSuccess}</span>
        </div>
      )}

      {/* Cards de Métricas */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Total de Alimentos</span>
            <div className="rounded-xl bg-slate-50 p-2 text-slate-600">
              <ShoppingBag size={18} />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{stats.total}</p>
          <p className="mt-1 text-xs text-slate-500">Mapeados para a lista de compras</p>
        </div>

        <div className={`rounded-2xl border p-5 shadow-sm transition ${
          stats.missing > 0 ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200/80 bg-white'
        }`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-amber-800">Sem Preço (Pendentes)</span>
            <div className={`rounded-xl p-2 ${stats.missing > 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-50 text-slate-600'}`}>
              <AlertTriangle size={18} />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-amber-950">{stats.missing}</p>
            {stats.missing > 0 && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">
                Atenção
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-amber-700">Necessitam de valor manual</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Mercado Livre</span>
            <div className="rounded-xl bg-blue-50 p-2 text-blue-600">
              <TrendingUp size={18} />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{stats.meli}</p>
          <p className="mt-1 text-xs text-slate-500">Médias obtidas automaticamente</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">Preço Manual</span>
            <div className="rounded-xl bg-emerald-50 p-2 text-emerald-600">
              <DollarSign size={18} />
            </div>
          </div>
          <p className="mt-3 text-2xl font-bold text-slate-900">{stats.manual}</p>
          <p className="mt-1 text-xs text-slate-500">Definidos pela administração</p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por alimento ou termo de busca..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 transition focus:border-[#00A884] focus:outline-none focus:ring-1 focus:ring-[#00A884]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
              filter === 'all'
                ? 'bg-[#00A884] text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Todos ({stats.total})
          </button>
          <button
            onClick={() => setFilter('missing')}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              filter === 'missing'
                ? 'bg-amber-600 text-white'
                : 'border border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
            }`}
          >
            <AlertTriangle size={14} />
            Sem Preço ({stats.missing})
          </button>
          <button
            onClick={() => setFilter('meli')}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
              filter === 'meli'
                ? 'bg-blue-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Mercado Livre ({stats.meli})
          </button>
          <button onClick={() => setFilter('reference')}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${filter === 'reference' ? 'bg-[#00A884] text-white' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
            Referência nacional ({stats.reference})
          </button>
          <button
            onClick={() => setFilter('manual')}
            className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
              filter === 'manual'
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            Manual ({stats.manual})
          </button>
          <button
            onClick={fetchItems}
            disabled={loading}
            title="Recarregar tabela"
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 transition hover:bg-slate-50 hover:text-slate-800 disabled:opacity-50"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Tabela de Preços */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        {loading ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center p-8 text-center">
            <RefreshCw size={32} className="animate-spin text-[#00A884]" />
            <p className="mt-3 text-sm font-semibold text-slate-700">Carregando catálogo de alimentos...</p>
          </div>
        ) : error ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center p-8 text-center">
            <AlertTriangle size={32} className="text-red-500" />
            <p className="mt-3 text-sm font-bold text-red-900">Falha ao carregar catálogo</p>
            <p className="mt-1 text-xs text-slate-500">{error}</p>
            <button
              onClick={fetchItems}
              className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Tentar novamente
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="flex min-h-[240px] flex-col items-center justify-center p-8 text-center">
            <ShoppingBag size={32} className="text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-700">Nenhum alimento encontrado</p>
            <p className="mt-1 text-xs text-slate-400">Verifique a busca ou o filtro selecionado.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/75 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3.5">Alimento</th>
                  <th className="px-5 py-3.5">Termo Mercado Livre</th>
                  <th className="whitespace-nowrap px-5 py-3.5">Preço Médio</th>
                  <th className="whitespace-nowrap px-5 py-3.5">Faixa (Mín – Máx)</th>
                  <th className="px-5 py-3.5">Origem</th>
                  <th className="px-5 py-3.5">Amostras MELI</th>
                  <th className="px-5 py-3.5">Última atualização</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredItems.map((item) => {
                  const hasPrice = item.price_avg !== null && item.price_avg > 0
                  const min = item.price_min
                  const max = item.price_max
                  const avg = item.price_avg
                  const hasRange = min !== null && max !== null && avg !== null && min > 0 && max > 0
                  const sameValue = hasRange && min === max
                  // Posicao da media dentro da faixa (0% = min, 100% = max).
                  const avgPct = hasRange && max > min
                    ? Math.min(100, Math.max(0, ((avg - min) / (max - min)) * 100))
                    : 50
                  return (
                    <tr key={item.food_name} className="transition hover:bg-slate-50/50">
                      <td className="px-5 py-4 font-semibold text-slate-900">
                        {item.food_name}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                          <Tag size={10} />
                          {item.search_term}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-bold">
                        {hasPrice ? (
                          <span className="whitespace-nowrap text-slate-900 tabular-nums">
                            {fmtBRL(item.price_avg as number)}
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-amber-700">— Sem preço</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {hasRange ? (
                          <div className="whitespace-nowrap">
                            <span className="text-xs font-semibold tabular-nums text-slate-700">
                              {sameValue ? fmtBRL(min as number) : (
                                <>
                                  {fmtBRL(min as number)} <span className="font-normal text-slate-400">–</span> {fmtBRL(max as number)}
                                </>
                              )}
                            </span>
                            {!sameValue && (
                              <div
                                className="relative mt-1.5 h-1.5 w-28 rounded-full bg-slate-200"
                                title={`Média: ${fmtBRL(avg as number)}`}
                              >
                                <span
                                  className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00A884] ring-2 ring-white"
                                  style={{ left: `${avgPct}%` }}
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        {item.source === 'manual' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200/80">
                            Manual
                          </span>
                        ) : hasPrice && item.source === 'meli' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700 border border-blue-200/80">
                            Mercado Livre
                          </span>
                        ) : hasPrice ? (
                          <span className="inline-flex rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">Referência nacional</span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-500">
                            Pendente
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-600">{item.results_count ?? 0}</td>
                      <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-600">{item.updated_at ? new Date(item.updated_at).toLocaleString('pt-BR') : 'Ainda não atualizado'}</td>
                      <td className="px-5 py-4">
                        {item.needs_manual || !hasPrice ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800 border border-amber-200">
                            <AlertTriangle size={12} className="text-amber-600" />
                            Pendente
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                            <CheckCircle2 size={12} className="text-emerald-600" />
                            Atualizado
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <button
                          onClick={() => {
                            setEditingItem(item)
                            setPriceInput(item.price_avg ? item.price_avg.toFixed(2).replace('.', ',') : '')
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-[#00A884] hover:bg-emerald-50 hover:text-[#007A60]"
                        >
                          <Edit2 size={13} />
                          {hasPrice ? 'Editar' : 'Definir'}
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Definição de Preço Manual */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-xs p-4 animate-fade-in">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-950">Definir Preço Manual</h3>
                <p className="mt-0.5 text-xs text-slate-500">{editingItem.food_name}</p>
              </div>
              <button
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePrice} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Preço de Referência (R$)
                </label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                    R$
                  </span>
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
                  Este valor substitui a média, o mínimo e o máximo de referência do item. Atualizações automáticas do Mercado Livre preservam o valor manual.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  disabled={saving}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#00A884] px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#008f70] disabled:opacity-50"
                >
                  {saving ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    'Salvar Preço'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
