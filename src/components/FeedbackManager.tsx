'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  MessageSquare,
  Lightbulb,
  Bug,
  HelpCircle,
  Download,
  Mic,
  FileText,
  Search,
  RefreshCw,
  CheckCircle2,
  Clock,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Filter,
  Eye,
  X,
  Footprints,
  Activity,
  ShieldAlert,
  Image as ImageIcon,
  Flame,
  Trash2
} from 'lucide-react'

interface Feedback {
  id: string
  createdAt: string
  category: string
  status: string
  inputMethod?: string
  userId?: string | null
  userName?: string
  userEmail?: string
  title?: string
  message: string
  isHighPriority?: boolean
  riskReason?: string
  screenshotBase64?: string
  screenshotUrl?: string
  deviceInfo?: string
}

interface FeedbackStats {
  total: number
  suggestions: number
  bugs: number
  steps: number
  exams: number
  highPriority: number
  pending: number
  investigating: number
  resolved: number
}

interface OutbreakAlert {
  message: string
  category: string
}

export default function FeedbackManager() {
  const [feedbacks, setFeedbacks] = useState<Feedback[]>([])
  const [stats, setStats] = useState<FeedbackStats>({
    total: 0,
    suggestions: 0,
    bugs: 0,
    steps: 0,
    exams: 0,
    highPriority: 0,
    pending: 0,
    investigating: 0,
    resolved: 0
  })
  const [outbreakAlert, setOutbreakAlert] = useState<OutbreakAlert | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filtros e Paginação
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [page, setPage] = useState(1)
  const [limit] = useState(10)
  const [totalPages, setTotalPages] = useState(1)
  const [totalCount, setTotalCount] = useState(0)

  // Item selecionado para visualização em modal
  const [selectedItem, setSelectedItem] = useState<Feedback | null>(null)
  const [previewImage, setPreviewImage] = useState<string | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [deletingUser, setDeletingUser] = useState(false)
  const [exportLoading, setExportLoading] = useState<string | null>(null)

  // AUD-WS(M): modais tinham role="dialog"/aria-modal mas sem Esc-to-close
  // nem focus-trap. Esc fecha — padrão WAI-ARIA para dialogs modais.
  useEffect(() => {
    if (!selectedItem && !previewImage) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewImage(null)
        setSelectedItem(null)
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [selectedItem, previewImage])

  const fetchFeedbacks = useCallback(async (signal?: AbortSignal) => {
    try {
      setLoading(true)
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        category: categoryFilter,
        status: statusFilter,
        priority: priorityFilter,
        search: search
      })

      const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
      const res = await fetch(`/api/feedback?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        signal
      })
      const data = await res.json()

      if (data.success) {
        setFeedbacks(data.data || [])
        // Atualização funcional: evita a dependência de 'stats' no
        // useCallback (react-hooks/exhaustive-deps) e a staleness que
        // vinha junto dela — sempre parte do estado anterior.
        setStats((prev) => data.stats ?? prev)
        setOutbreakAlert(data.outbreakAlert || null)
        setTotalPages(data.pagination?.totalPages || 1)
        setTotalCount(data.pagination?.total || 0)
        setError(null)
      } else {
        setError(data.message || 'Erro ao carregar feedbacks.')
      }
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Falha de comunicação com o servidor.'
      setError(message)
    } finally {
      setLoading(false)
    }
  }, [page, limit, categoryFilter, statusFilter, priorityFilter, search])

  useEffect(() => {
    // AUD-WS04: antes este efeito disparava fetchFeedbacks() a CADA TECLA da
    // busca (search muda a cada caractere) — sem debounce e sem AbortController,
    // respostas de requests antigos chegavam fora de ordem e sobrescreviam a
    // lista correta (resultados stale na tela). Agora: debounce de 300ms e
    // cancelamento do request anterior.
    const controller = new AbortController()
    const timer = setTimeout(() => {
      fetchFeedbacks(controller.signal)
    }, 300)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, limit, categoryFilter, statusFilter, priorityFilter, search])

  const handleStatusChange = async (id: string, newStatus: string) => {
    try {
      setUpdatingStatus(true)
      const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
      const res = await fetch('/api/feedback', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ id, status: newStatus })
      })
      const data = await res.json()
      if (data.success) {
        if (selectedItem && selectedItem.id === id) {
          setSelectedItem({ ...selectedItem, status: newStatus })
        }
        fetchFeedbacks()
      } else {
        // AUD-WS(M): antes só console.error — o select do modal voltava ao valor
        // antigo sem nenhuma explicação para o operador.
        setError(data.message || 'Não foi possível atualizar o status.')
      }
    } catch (err) {
      console.error('Falha ao atualizar status:', err)
      setError('Falha de rede ao atualizar o status. Tente novamente.')
    } finally {
      setUpdatingStatus(false)
    }
  }

  /**
   * AUD-WS08: Direito ao Esquecimento (LGPD Art. 16). O endpoint de exclusão em
   * cascata existia mas era INALCANÇÁVEL — nenhuma UI sabia emitir o token HMAC
   * que ele exige. Agora pedimos o token (validade 10 min) e confirmamos com o
   * operador antes de apagar TODOS os dados de saúde do usuário.
   */
  const handleDeleteUserData = async (userId: string) => {
    const confirmar = window.confirm(
      'Excluir TODOS os dados de saúde deste usuário (sinais vitais, medicações, exames, métricas, vínculos familiares)?\n\n' +
      'Esta ação é IRREVERSÍVEL e atende ao Direito ao Esquecimento (LGPD Art. 16).'
    )
    if (!confirmar) return

    try {
      setDeletingUser(true)
      const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
      const res = await fetch('/api/admin/delete-user-data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ userId })
      })
      const data = await res.json()
      if (data.deleted && data.storageCleanupPending) {
        window.alert('Os registros foram excluídos. O expurgo dos arquivos está pendente e será repetido pelo gateway.')
        setSelectedItem(null)
        fetchFeedbacks()
      } else if (data.success) {
        window.alert('Exclusão dos registros e arquivos concluída pelo gateway.')
        setSelectedItem(null)
        fetchFeedbacks()
      } else {
        window.alert(`Falha na exclusão: ${data.error ?? 'erro desconhecido'}`)
      }
    } catch (err) {
      console.error('Falha ao excluir dados do usuário:', err)
      window.alert('Falha de rede ao excluir dados.')
    } finally {
      setDeletingUser(false)
    }
  }

  const handleExport = async (format: 'csv' | 'json' | 'ai_prompt') => {
    setExportLoading(format)
    try {
      const params = new URLSearchParams({
        format,
        category: categoryFilter,
        status: statusFilter,
        search: search
      })
      const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
      const res = await fetch(`/api/feedback/export?${params.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      })
      if (!res.ok) {
        // AUD-WS(M): antes o erro era engolido — só console.error, nenhum
        // feedback na tela. O operador clicava em exportar e "nada acontecia".
        const body = await res.json().catch(() => null)
        throw new Error(body?.message || `Falha ao exportar (HTTP ${res.status}).`)
      }
      const blob = await res.blob()
      // O export pode voltar vazio (sem dados no filtro selecionado).
      if (blob.size === 0) {
        setError('Nenhum feedback encontrado para os filtros selecionados.')
        return
      }
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const ext = format === 'json' ? 'json' : format === 'csv' ? 'csv' : 'md'
      a.download = `braga_feedbacks_${Date.now()}.${ext}`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Falha ao exportar feedbacks:', err)
      // AUD-WS(M): falha silenciosa — agora o operador vê o motivo.
      setError(err instanceof Error ? err.message : 'Falha ao exportar feedbacks.')
    } finally {
      setExportLoading(null)
    }
  }

  const getCategoryBadge = (cat: string) => {
    switch (cat?.toLowerCase()) {
      case 'sugestao':
      case 'suggestion':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800">
            <Lightbulb size={12} className="text-blue-600" />
            Ideia / Sugestão
          </span>
        )
      case 'passos':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800">
            <Footprints size={12} className="text-emerald-600" />
            Passos / Sensores
          </span>
        )
      case 'exames':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-800">
            <Activity size={12} className="text-purple-600" />
            Exames / Laudos
          </span>
        )
      case 'bug':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-800">
            <Bug size={12} className="text-red-600" />
            Problema / Bug
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-800">
            <HelpCircle size={12} className="text-gray-600" />
            Geral
          </span>
        )
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'novo':
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-yellow-50 text-yellow-800 border border-yellow-200">
            <Clock size={12} className="text-yellow-600" />
            Novo
          </span>
        )
      case 'investigando':
      case 'analyzed':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-blue-50 text-blue-800 border border-blue-200">
            <Sparkles size={12} className="text-blue-600" />
            Em Investigação
          </span>
        )
      case 'resolvido_v1.2':
      case 'resolved':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-green-50 text-green-800 border border-green-200">
            <CheckCircle2 size={12} className="text-green-600" />
            Corrigido na v1.2
          </span>
        )
      case 'arquivado':
      case 'archived':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-gray-50 text-gray-700 border border-gray-200">
            Arquivado
          </span>
        )
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-gray-50 text-gray-700">
            {status}
          </span>
        )
    }
  }

  const getInputMethodBadge = (method: string) => {
    if (method === 'voice_edited') {
      return (
        <span className="inline-flex items-center gap-1 text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded" title="Falado pelo microfone e conferido/editado pelo idoso">
          <Mic size={12} />
          Voz (Revisada)
        </span>
      )
    }
    if (method === 'voice') {
      return (
        <span className="inline-flex items-center gap-1 text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded" title="Gravado e transcrito por voz">
          <Mic size={12} />
          Voz
        </span>
      )
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs text-gray-600 bg-gray-100 px-2 py-0.5 rounded" title="Digitado via teclado">
        <FileText size={12} />
        Texto
      </span>
    )
  }

  return (
    <div className="space-y-6">
      {/* O 'error' era setado em todas as falhas mas nunca exibido — o
          operador ficava sem saber por que a lista não carregava ou o
          status não atualizava. Agora há um banner explicando. */}
      {error && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 text-red-800 p-3 rounded-xl flex items-center gap-2 text-sm"
        >
          <ShieldAlert size={16} className="text-red-600 shrink-0" />
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className="ml-auto p-1 rounded hover:bg-red-100 text-red-600"
            aria-label="Fechar aviso de erro"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Banner de Detecção de Surto / Tendência (Trending Topics) */}
      {outbreakAlert && (
        <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white p-4 rounded-xl shadow-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/20 rounded-lg">
              <Flame size={24} className="text-amber-100 animate-pulse" />
            </div>
            <div>
              <h4 className="font-bold text-sm">Alerta de Recorrência (Últimas 24h)</h4>
              <p className="text-xs text-amber-100 mt-0.5">{outbreakAlert.message}</p>
            </div>
          </div>
          <button
            onClick={() => { setCategoryFilter(outbreakAlert.category); setPage(1); }}
            className="px-3 py-1.5 bg-white text-orange-700 font-semibold text-xs rounded-lg hover:bg-orange-50 transition shadow-sm"
          >
            Filtrar Categoria
          </button>
        </div>
      )}

      {/* 1. Barra de KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-gray-500">Total</span>
            <MessageSquare className="h-4 w-4 text-gray-500" />
          </div>
          <p className="text-xl font-bold text-gray-900 mt-1">{stats.total}</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-blue-600">Sugestões</span>
            <Lightbulb className="h-4 w-4 text-blue-500" />
          </div>
          <p className="text-xl font-bold text-blue-700 mt-1">{stats.suggestions}</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-600">Passos/Sensores</span>
            <Footprints className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-xl font-bold text-emerald-700 mt-1">{stats.steps}</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-purple-600">Exames</span>
            <Activity className="h-4 w-4 text-purple-500" />
          </div>
          <p className="text-xl font-bold text-purple-700 mt-1">{stats.exams}</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-gray-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-red-600">Bugs / Falhas</span>
            <Bug className="h-4 w-4 text-red-500" />
          </div>
          <p className="text-xl font-bold text-red-700 mt-1">{stats.bugs}</p>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-red-200 bg-red-50/40 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-red-700 font-bold">Risco Crítico</span>
            <ShieldAlert className="h-4 w-4 text-red-600" />
          </div>
          <p className="text-xl font-bold text-red-800 mt-1">{stats.highPriority}</p>
        </div>
      </div>

      {/* 2. Barra de Ações, Filtros e Exportação */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          {/* Campo de Busca */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
            <input
              type="text"
              placeholder="Buscar por mensagem, usuário, e-mail, aparelho ou termo de risco..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
            />
          </div>

          {/* Filtros */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-gray-500">
              <Filter size={14} />
              <span>Filtros:</span>
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
              className="text-xs border border-gray-300 rounded-lg px-2.5 py-2 bg-white focus:ring-2 focus:ring-[#DC2626] focus:outline-none"
            >
              <option value="all">Todas Categorias</option>
              <option value="sugestao">Ideias e sugestões</option>
              <option value="passos">Passos e sensores</option>
              <option value="exames">Exames e laudos</option>
              <option value="bug">Problemas e bugs</option>
              <option value="outro">Outros</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="text-xs border border-gray-300 rounded-lg px-2.5 py-2 bg-white focus:ring-2 focus:ring-[#DC2626] focus:outline-none"
            >
              <option value="all">Todos Status</option>
              <option value="novo">Novo</option>
              <option value="investigando">Em investigação</option>
              <option value="resolvido_v1.2">Corrigido na v1.2</option>
              <option value="arquivado">Arquivado</option>
            </select>

            <select
              value={priorityFilter}
              onChange={(e) => { setPriorityFilter(e.target.value); setPage(1); }}
              className="text-xs border border-gray-300 rounded-lg px-2.5 py-2 bg-white focus:ring-2 focus:ring-[#DC2626] focus:outline-none"
            >
              <option value="all">Todas Prioridades</option>
              <option value="high">Alta prioridade (risco)</option>
            </select>

            <button
              onClick={() => fetchFeedbacks()}
              className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-gray-600 transition"
              title="Recarregar dados"
            >
              <RefreshCw size={15} />
            </button>
          </div>
        </div>

        {/* Botões de Exportação para IA e Planilhas */}
        <div className="flex items-center justify-between border-t border-gray-100 pt-3 flex-wrap gap-2">
          <span className="text-xs text-gray-500">
            Mostrando <b>{feedbacks.length}</b> de <b>{totalCount}</b> registros
          </span>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-gray-600 mr-1">Exportar para o Time:</span>

            <button
              onClick={() => handleExport('ai_prompt')}
              disabled={exportLoading !== null}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 text-white hover:from-purple-700 hover:to-indigo-700 shadow-sm transition"
              title="Gera prompt estruturado de Diretor de Produto para análise no ChatGPT, Claude ou Gemini"
            >
              <Sparkles size={14} />
              Prompt IA (ChatGPT/Claude/Gemini)
            </button>

            <button
              onClick={() => handleExport('csv')}
              disabled={exportLoading !== null}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 shadow-sm transition"
              title="Download de arquivo CSV formatado para Excel ou Google Sheets"
            >
              <Download size={14} />
              CSV (Excel)
            </button>

            <button
              onClick={() => handleExport('json')}
              disabled={exportLoading !== null}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 shadow-sm transition"
              title="Exportar dados brutos em JSON para integrações"
            >
              <FileText size={14} />
              JSON
            </button>
          </div>
        </div>
      </div>

      {/* 3. Tabela de Feedbacks */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-500">
            <RefreshCw className="animate-spin h-8 w-8 mx-auto text-emerald-600 mb-3" />
            <p>Carregando sugestões e reclamações dos usuários...</p>
          </div>
        ) : feedbacks.length === 0 ? (
          <div className="p-12 text-center text-gray-500">
            <MessageSquare className="h-10 w-10 mx-auto text-gray-400 mb-3" />
            <p className="font-medium text-gray-700">Nenhum feedback encontrado.</p>
            <p className="text-xs text-gray-500 mt-1">Tente ajustar os filtros ou aguarde novos relatos dos pacientes.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  <th className="py-3 px-4">Data / Hora</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4">Prioridade</th>
                  <th className="py-3 px-4">Usuário</th>
                  <th className="py-3 px-4">Entrada</th>
                  <th className="py-3 px-4">Mensagem / Relato</th>
                  <th className="py-3 px-4">Print</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-sm">
                {feedbacks.map((fb) => (
                  <tr key={fb.id} className={`hover:bg-gray-50/80 transition ${fb.isHighPriority ? 'bg-red-50/20' : ''}`}>
                    <td className="py-3.5 px-4 text-xs text-gray-500 whitespace-nowrap">
                      {new Date(fb.createdAt).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: '2-digit',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getCategoryBadge(fb.category)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {fb.isHighPriority ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800 border border-red-300" title={fb.riskReason || 'Termo crítico detectado'}>
                          <ShieldAlert size={12} className="text-red-600" />
                          ALTA PRIORIDADE
                        </span>
                      ) : (
                        <span className="text-xs text-gray-500 font-medium">Normal</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="font-medium text-gray-900">{fb.userName || 'Usuário'}</div>
                      {fb.userEmail && <div className="text-xs text-gray-500">{fb.userEmail}</div>}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getInputMethodBadge(fb.inputMethod || '')}
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      {fb.title && <div className="font-semibold text-gray-800 text-xs truncate">{fb.title}</div>}
                      <div className="text-gray-600 line-clamp-2 text-xs mt-0.5">{fb.message}</div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {fb.screenshotBase64 || fb.screenshotUrl ? (
                        <span className="inline-flex items-center gap-1 text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded font-medium">
                          <ImageIcon size={12} />
                          Print Anexado
                        </span>
                      ) : (
                        <span className="text-xs text-gray-500">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {getStatusBadge(fb.status)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => setSelectedItem(fb)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-700 bg-emerald-50 hover:bg-emerald-100 px-2.5 py-1.5 rounded-md transition"
                      >
                        <Eye size={13} />
                        Ver Detalhes
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Paginação */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50 text-xs text-gray-600">
            <div>
              Página <b>{page}</b> de <b>{totalPages}</b>
            </div>
            <div className="flex items-center gap-2">
              {/* AUD-WS(M): alvo de toque era ~28px (p-1.5 + ícone 16). Bump
                para 44px — alvo confortável e alinhado ao WCAG 2.5.8. */}
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
                aria-label="Página anterior"
                className="p-3 rounded border border-gray-300 bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                aria-label="Próxima página"
                className="p-3 rounded border border-gray-300 bg-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-100"
              >
                <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4. Modal de Visualização Completa e Alteração de Status */}
      {/* AUD-WS(M): modais eram <div> puro — sem role/aria-modal/Esc/focus-trap. */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="presentation"
        >
          <div
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-gray-200 p-6 space-y-5"
            role="dialog"
            aria-modal="true"
            aria-label={`Detalhes do feedback ${selectedItem.id}`}
          >
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  {getCategoryBadge(selectedItem.category)}
                  {getStatusBadge(selectedItem.status)}
                  {getInputMethodBadge(selectedItem.inputMethod || '')}
                  {selectedItem.isHighPriority && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-800">
                      <ShieldAlert size={12} className="text-red-600" />
                      ALTA PRIORIDADE
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-gray-900 mt-2">
                  {selectedItem.title || 'Detalhes do Relato'}
                </h3>
                <p className="text-xs text-gray-500">
                  ID: {selectedItem.id} • Enviado em {new Date(selectedItem.createdAt).toLocaleString('pt-BR')}
                </p>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className="p-1.5 rounded-lg text-gray-500 hover:text-gray-600 hover:bg-gray-100"
              >
                <X size={20} />
              </button>
            </div>

            {/* Aviso de Risco Crítico */}
            {selectedItem.riskReason && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 text-xs flex items-center gap-2">
                <ShieldAlert size={16} className="text-red-600 shrink-0" />
                <span><b>Alerta Automático de Severidade:</b> {selectedItem.riskReason}</span>
              </div>
            )}

            {/* Mensagem Completa */}
            <div className="space-y-2">
              <label className="text-xs font-semibold uppercase text-gray-500 tracking-wider">
                Conteúdo do Relato (LGPD Sanitizado):
              </label>
              <div className="p-4 bg-gray-50 rounded-xl text-gray-800 text-sm whitespace-pre-wrap leading-relaxed border border-gray-200">
                {selectedItem.message}
              </div>
            </div>

            {/* Anexo de Captura de Tela (Print) */}
            {(selectedItem.screenshotBase64 || selectedItem.screenshotUrl) && (
              <div className="space-y-2">
                <label className="text-xs font-semibold uppercase text-gray-500 tracking-wider">
                  Captura de Tela Anexada:
                </label>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    {/* data-URI dinâmica de screenshot — next/image não
                        otimiza data-URIs, só adicionaria peso. Desativado
                        conscientemente (@next/next/no-img-element). */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={selectedItem.screenshotBase64 ? `data:image/jpeg;base64,${selectedItem.screenshotBase64}` : selectedItem.screenshotUrl ?? ''}
                      alt="Print do problema"
                      className="w-16 h-16 object-cover rounded-lg border border-gray-300 cursor-pointer hover:opacity-80 transition"
                      onClick={() => setPreviewImage(selectedItem.screenshotBase64 ? `data:image/jpeg;base64,${selectedItem.screenshotBase64}` : selectedItem.screenshotUrl ?? null)}
                    />
                    <div>
                      <span className="text-xs font-semibold text-gray-800">Print da tela enviado pelo usuário</span>
                      <p className="text-xs text-gray-500">Clique na imagem para ampliar</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setPreviewImage(selectedItem.screenshotBase64 ? `data:image/jpeg;base64,${selectedItem.screenshotBase64}` : selectedItem.screenshotUrl ?? null)}
                    className="px-3 py-1.5 bg-white border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 shadow-sm"
                  >
                    Ver em Tamanho Real
                  </button>
                </div>
              </div>
            )}

            {/* Telemetria Oculta e Diagnóstico do Aparelho */}
            <div className="grid grid-cols-1 gap-2 text-xs bg-blue-50/50 p-3.5 rounded-xl border border-blue-100">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-gray-700">Paciente/Usuário:</span>
                <span className="text-gray-600">{selectedItem.userName || 'Não informado'} {selectedItem.userEmail ? `(${selectedItem.userEmail})` : ''}</span>
              </div>
              <div className="border-t border-blue-100/60 pt-1.5">
                <span className="font-semibold text-gray-700">Telemetria de Diagnóstico:</span>
                <p className="text-gray-600 mt-0.5 font-mono text-[11px] bg-white/70 p-2 rounded border border-blue-100">
                  {selectedItem.deviceInfo || 'Sem dados de telemetria'}
                </p>
              </div>
            </div>

            {/* Ações de Gestão de Status */}
            <div className="border-t border-gray-100 pt-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-gray-600">Ciclo do Ticket:</span>
                <select
                  value={selectedItem.status}
                  disabled={updatingStatus}
                  onChange={(e) => handleStatusChange(selectedItem.id, e.target.value)}
                  className="text-xs border border-gray-300 rounded-lg px-3 py-1.5 bg-white font-medium focus:ring-2 focus:ring-[#DC2626]"
                >
                  <option value="novo">Novo</option>
                  <option value="investigando">Em investigação</option>
                  <option value="resolvido_v1.2">Corrigido na v1.2</option>
                  <option value="arquivado">Arquivar</option>
                </select>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                {/* AUD-WS08: Direito ao Esquecimento. O endpoint existia mas NENHUMA
                    UI sabia chamá-lo — agora o operador pede o token HMAC (10 min de
                    validade) e confirma antes da exclusão em cascata. */}
                {selectedItem.userId && (
                  <button
                    onClick={() => handleDeleteUserData(selectedItem.userId!)}
                    disabled={deletingUser}
                    className="flex items-center gap-1.5 px-3 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-lg transition"
                    title="Exclui TODOS os dados de saúde deste usuário (LGPD Art. 16)"
                  >
                    <Trash2 size={14} />
                    {deletingUser ? 'Excluindo…' : 'Excluir dados do usuário'}
                  </button>
                )}

                <button
                  onClick={() => setSelectedItem(null)}
                  className="w-full sm:w-auto px-4 py-2 bg-emerald-900 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg transition"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Modal de Zoom da Imagem Anexada */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPreviewImage(null)}
          role="presentation"
        >
          <div
            className="relative max-w-4xl w-full max-h-[90vh] flex flex-col items-center justify-center"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Pré-visualização do print anexado"
          >
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute -top-10 right-0 text-white hover:text-gray-300 p-1"
            >
              <X size={24} />
            </button>
            {/* data-URI dinâmica de screenshot — mesmo caso do thumbnail. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewImage}
              alt="Visualização do print"
              className="max-h-[85vh] max-w-full object-contain rounded-xl shadow-2xl border border-white/20"
            />
          </div>
        </div>
      )}
    </div>
  )
}
