'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building2, RefreshCw, Save, ShieldCheck, SlidersHorizontal, Sparkles, Users } from 'lucide-react'

interface RuntimeLimits {
  defaultClinicSeatLimit: number
  b2cAiDailyQuota: number
  b2bAiMonthlyPilotQuota: number
  b2bAiDailyThreadLimit: number
  b2bPilotMaxPrograms?: number
  b2bPilotOpen?: boolean
  updatedBy: string | null
  updatedAt: string | null
}

interface RuntimeUsage {
  b2cRequestsToday: number
  b2cActiveUsersToday: number
  b2cUsersAtLimitToday: number
  b2bAiRepliesThisMonth: number
  totalPrograms: number
  approvedPrograms: number
  pendingPrograms: number
}

interface LimitsSnapshot {
  success: boolean
  limits: RuntimeLimits
  usage: RuntimeUsage
}

interface PartnerProgramItem {
  programId: string
  ownerUserId: string
  companyName: string
  programName: string
  cnpj: string | null
  approvalStatus: string
  reviewNote: string | null
  inviteCode: string | null
  invitePaused: boolean
  aiPaused: boolean
  seatLimit: number
  aiMonthlyQuotaOverride?: number | null
  aiMonthlyUsed?: number | null
  activeParticipants: number
  autoKybStatus?: string | null
  autoKybFlags?: string[]
  city?: string | null
  state?: string | null
  updatedAt?: string | null
}

interface ClinicDraft {
  seatLimit: string
  aiMonthlyQuotaOverride: string
  invitePaused: boolean
  aiPaused: boolean
  note: string
}

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  APPROVED: { label: 'Aprovada', className: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  PENDING_REVIEW: { label: 'Em análise', className: 'bg-amber-50 text-amber-800 border-amber-200' },
  CHANGES_REQUESTED: { label: 'Ajustes pedidos', className: 'bg-orange-50 text-orange-800 border-orange-200' },
  DRAFT: { label: 'Rascunho', className: 'bg-slate-100 text-slate-700 border-slate-200' },
  SUSPENDED: { label: 'Suspensa', className: 'bg-red-50 text-red-800 border-red-200' },
  REJECTED: { label: 'Recusada', className: 'bg-rose-50 text-rose-800 border-rose-200' },
}

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#00A884] focus:outline-none focus:ring-2 focus:ring-emerald-100'
const primaryBtn =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#007A60] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#00634e] disabled:opacity-50'
const secondaryBtn =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50'

async function adminApi<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const token = sessionStorage.getItem('braga_admin_token')
  const response = await fetch(`/api/admin/${path}`, {
    method,
    cache: 'no-store',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new Error(data.detail || 'Falha na operação administrativa.')
  }
  return data as T
}

function formatDate(value: string | null | undefined): string {
  if (!value) return 'Nunca alterado manualmente'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString('pt-BR')
}

export default function ClinicsAndLimitsPanel() {
  const [limits, setLimits] = useState<RuntimeLimits | null>(null)
  const [usage, setUsage] = useState<RuntimeUsage | null>(null)
  const [programs, setPrograms] = useState<PartnerProgramItem[]>([])
  const [drafts, setDrafts] = useState<Record<string, ClinicDraft>>({})

  const [defaultSeatInput, setDefaultSeatInput] = useState('10')
  const [b2cQuotaInput, setB2cQuotaInput] = useState('25')
  const [b2bMonthlyInput, setB2bMonthlyInput] = useState('30')
  const [b2bThreadInput, setB2bThreadInput] = useState('15')
  const [b2bPilotMaxInput, setB2bPilotMaxInput] = useState('20')
  const [b2bPilotOpenInput, setB2bPilotOpenInput] = useState(true)
  const [globalReason, setGlobalReason] = useState('')

  const [statusFilter, setStatusFilter] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [savingGlobal, setSavingGlobal] = useState(false)
  const [busyProgramId, setBusyProgramId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const syncProgramDrafts = useCallback((items: PartnerProgramItem[]) => {
    setDrafts(() => {
      const next: Record<string, ClinicDraft> = {}
      for (const p of items) {
        next[p.programId] = {
          seatLimit: String(p.seatLimit),
          aiMonthlyQuotaOverride:
            p.aiMonthlyQuotaOverride !== null && p.aiMonthlyQuotaOverride !== undefined
              ? String(p.aiMonthlyQuotaOverride)
              : '',
          invitePaused: p.invitePaused,
          aiPaused: p.aiPaused,
          note: '',
        }
      }
      return next
    })
  }, [])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams({ limit: '100', offset: '0' })
      if (statusFilter) params.set('status', statusFilter)
      const [limitsRes, programsRes] = await Promise.all([
        adminApi<LimitsSnapshot>('limits'),
        adminApi<{ success: boolean; programs: PartnerProgramItem[] }>(
          `b2b/programs?${params.toString()}`,
        ),
      ])
      setLimits(limitsRes.limits)
      setUsage(limitsRes.usage)
      setDefaultSeatInput(String(limitsRes.limits.defaultClinicSeatLimit))
      setB2cQuotaInput(String(limitsRes.limits.b2cAiDailyQuota))
      setB2bMonthlyInput(String(limitsRes.limits.b2bAiMonthlyPilotQuota))
      setB2bThreadInput(String(limitsRes.limits.b2bAiDailyThreadLimit))
      setB2bPilotMaxInput(String(limitsRes.limits.b2bPilotMaxPrograms ?? 20))
      setB2bPilotOpenInput(limitsRes.limits.b2bPilotOpen ?? true)

      const list = programsRes.programs || []
      setPrograms(list)
      syncProgramDrafts(list)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha ao carregar clínicas e limites.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter, syncProgramDrafts])

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadAll()
    }, 0)
    return () => clearTimeout(timer)
  }, [loadAll])

  const filteredPrograms = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return programs
    return programs.filter((p) =>
      [p.programName, p.companyName, p.cnpj || '', p.inviteCode || '', p.city || '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }, [programs, search])

  const handleSaveGlobalLimits = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingGlobal(true)
    setError('')
    setNotice('')
    try {
      const payload = {
        defaultClinicSeatLimit: Number(defaultSeatInput),
        b2cAiDailyQuota: Number(b2cQuotaInput),
        b2bAiMonthlyPilotQuota: Number(b2bMonthlyInput),
        b2bAiDailyThreadLimit: Number(b2bThreadInput),
        b2bPilotMaxPrograms: Number(b2bPilotMaxInput),
        b2bPilotOpen: b2bPilotOpenInput,
        ...(globalReason.trim() ? { reason: globalReason.trim() } : {}),
      }
      const res = await adminApi<{ success: boolean; limits: RuntimeLimits }>(
        'limits',
        'PATCH',
        payload,
      )
      setLimits(res.limits)
      setGlobalReason('')
      setNotice('Limites globais atualizados e aplicados imediatamente.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar os limites globais.')
    } finally {
      setSavingGlobal(false)
    }
  }

  const updateDraft = (programId: string, patch: Partial<ClinicDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [programId]: { ...(prev[programId] || { seatLimit: '10', aiMonthlyQuotaOverride: '', invitePaused: false, aiPaused: false, note: '' }), ...patch },
    }))
  }

  const runProgramAction = async (
    program: PartnerProgramItem,
    action: 'update_limits' | 'approve' | 'request_changes' | 'reject' | 'suspend' | 'demote',
  ) => {
    const draft = drafts[program.programId]
    if (!draft) return
    setBusyProgramId(program.programId)
    setError('')
    setNotice('')

    try {
      const payload: Record<string, unknown> = { action }
      if (action === 'update_limits' || action === 'approve') {
        const seatNum = Number(draft.seatLimit)
        if (!Number.isSafeInteger(seatNum) || seatNum < 1 || seatNum > 10000) {
          throw new Error('Informe um limite de vagas inteiro entre 1 e 10000.')
        }
        payload.seatLimit = seatNum
        if (draft.aiMonthlyQuotaOverride.trim() === '') {
          payload.aiMonthlyQuotaOverride = null
        } else {
          const overrideNum = Number(draft.aiMonthlyQuotaOverride)
          if (!Number.isSafeInteger(overrideNum) || overrideNum < 0 || overrideNum > 100000) {
            throw new Error('Cota mensal de IA da clínica deve ser um número inteiro entre 0 e 100000.')
          }
          payload.aiMonthlyQuotaOverride = overrideNum
        }
      }
      if (action === 'update_limits') {
        payload.invitePaused = draft.invitePaused
        payload.aiPaused = draft.aiPaused
      }
      if (draft.note.trim()) {
        payload.note = draft.note.trim()
      }

      const res = await adminApi<{ success: boolean; program: PartnerProgramItem }>(
        `b2b/programs/${program.programId}/review`,
        'POST',
        payload,
      )
      setPrograms((prev) =>
        prev.map((item) => (item.programId === program.programId ? res.program : item)),
      )
      updateDraft(program.programId, {
        seatLimit: String(res.program.seatLimit),
        aiMonthlyQuotaOverride:
          res.program.aiMonthlyQuotaOverride !== null && res.program.aiMonthlyQuotaOverride !== undefined
            ? String(res.program.aiMonthlyQuotaOverride)
            : '',
        invitePaused: res.program.invitePaused,
        aiPaused: res.program.aiPaused,
        note: '',
      })
      setNotice(`Programa "${res.program.programName}" atualizado com sucesso.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar o programa.')
    } finally {
      setBusyProgramId(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1680px] space-y-6">
      <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div>
          <p className="text-sm font-semibold text-[#007A60]">Teste Aberto · Governança B2C & B2B</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 lg:text-3xl">
            Clínicas & Limites
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Ajuste em tempo real a cota diária de IA e o limite de participantes de cada clínica sem cobrar nada no aplicativo.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
            <ShieldCheck size={15} />
            Sem cobrança · Limites ativos em produção
          </div>
          <button type="button" onClick={() => void loadAll()} disabled={loading} className={secondaryBtn}>
            <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
            Atualizar
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          {notice}
        </div>
      )}

      {/* Indicadores operacionais */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">IA Pessoal Hoje (B2C)</span>
            <Sparkles size={18} className="text-[#007A60]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950">{usage?.b2cRequestsToday ?? 0} chamadas</p>
          <p className="mt-1 text-xs text-slate-500">
            {usage?.b2cActiveUsersToday ?? 0} usuários ativos hoje · {usage?.b2cUsersAtLimitToday ?? 0} atingiram o teto diário
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Clínicas Parceiras</span>
            <Building2 size={18} className="text-[#007A60]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950">
            {usage?.approvedPrograms ?? 0} aprovadas
            <span className="ml-2 text-sm font-medium text-slate-500">de {usage?.totalPrograms ?? 0}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {usage?.pendingPrograms ?? 0} aguardando análise KYB
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Recepcionista IA no Mês (B2B)</span>
            <Users size={18} className="text-[#007A60]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-950">{usage?.b2bAiRepliesThisMonth ?? 0} respostas</p>
          <p className="mt-1 text-xs text-slate-500">
            Padrão atual: {limits?.b2bAiMonthlyPilotQuota ?? 30}/mês por clínica · {limits?.b2bAiDailyThreadLimit ?? 15}/dia por conversa
          </p>
        </div>
      </section>

      {/* Seção 1: Limites Globais */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal size={20} className="text-[#007A60]" />
            <div>
              <h2 className="text-lg font-bold text-slate-950">Limites globais do Teste Aberto</h2>
              <p className="text-xs text-slate-500">
                Última alteração: {formatDate(limits?.updatedAt)} {limits?.updatedBy ? `por ${limits.updatedBy}` : ''}
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveGlobalLimits} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Vagas padrão por nova clínica</span>
              <input
                type="number"
                min={1}
                max={10000}
                required
                value={defaultSeatInput}
                onChange={(e) => setDefaultSeatInput(e.target.value)}
                className={inputClass}
              />
              <span className="block text-[11px] text-slate-500">Aplicado ao criar clínicas novas (1 a 10.000).</span>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Cota diária de IA pessoal (B2C)</span>
              <input
                type="number"
                min={0}
                max={5000}
                required
                value={b2cQuotaInput}
                onChange={(e) => setB2cQuotaInput(e.target.value)}
                className={inputClass}
              />
              <span className="block text-[11px] text-slate-500">Chamadas LLM/dia por usuário. Use 0 para pausar IA B2C.</span>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Cota mensal IA por clínica (B2B)</span>
              <input
                type="number"
                min={0}
                max={100000}
                required
                value={b2bMonthlyInput}
                onChange={(e) => setB2bMonthlyInput(e.target.value)}
                className={inputClass}
              />
              <span className="block text-[11px] text-slate-500">Padrão mensal quando a clínica não tem cota individual.</span>
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Turnos/dia por conversa IA (B2B)</span>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={b2bThreadInput}
                onChange={(e) => setB2bThreadInput(e.target.value)}
                className={inputClass}
              />
              <span className="block text-[11px] text-slate-500">Máximo de respostas automáticas por paciente/dia.</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 md:grid-cols-2">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Limite de clínicas no piloto do site (/empresas)</span>
              <input
                type="number"
                min={1}
                max={5000}
                required
                value={b2bPilotMaxInput}
                onChange={(e) => setB2bPilotMaxInput(e.target.value)}
                className={inputClass}
              />
              <span className="block text-[11px] text-slate-500">Controla o contador público de vagas em bragasaude.online/empresas.</span>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={b2bPilotOpenInput}
                onChange={(e) => setB2bPilotOpenInput(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#007A60] focus:ring-[#00A884]"
              />
              <span className="space-y-0.5">
                <span className="block text-xs font-semibold text-slate-800">
                  Aceitar novos cadastros de clínicas pelo site oficial
                </span>
                <span className="block text-[11px] text-slate-500">
                  Desmarque para pausar temporariamente novas solicitações em bragasaude.online/empresas.
                </span>
              </span>
            </label>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="block flex-1 space-y-1.5">
              <span className="text-xs font-semibold text-slate-700">Observação para auditoria (opcional)</span>
              <input
                type="text"
                maxLength={300}
                placeholder="Ex.: Ajuste inicial para abertura do teste aberto"
                value={globalReason}
                onChange={(e) => setGlobalReason(e.target.value)}
                className={inputClass}
              />
            </label>
            <button type="submit" disabled={savingGlobal || loading} className={primaryBtn}>
              <Save size={16} />
              {savingGlobal ? 'Salvando...' : 'Salvar limites globais'}
            </button>
          </div>
        </form>
      </section>

      {/* Seção 2: Gestão individual por clínica */}
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-950">Clínicas parceiras (limites individuais e KYB)</h2>
            <p className="text-xs text-slate-500">
              Ajuste vagas (`seat_limit`), cota mensal de IA, pausa de convites ou aprove solicitações em análise.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filtrar clínicas por status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="">Todos os status</option>
              <option value="PENDING_REVIEW">Em análise (KYB)</option>
              <option value="APPROVED">Aprovadas</option>
              <option value="CHANGES_REQUESTED">Ajustes pedidos</option>
              <option value="SUSPENDED">Suspensas</option>
              <option value="DRAFT">Rascunhos</option>
              <option value="REJECTED">Recusadas</option>
            </select>
            <input
              type="search"
              aria-label="Buscar clínica"
              placeholder="Buscar nome, CNPJ ou código..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-64 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            />
          </div>
        </div>

        {loading && programs.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Carregando clínicas parceiras...</p>
        ) : filteredPrograms.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">Nenhuma clínica encontrada para o filtro selecionado.</p>
        ) : (
          <div className="space-y-4">
            {filteredPrograms.map((program) => {
              const draft = drafts[program.programId] || {
                seatLimit: String(program.seatLimit),
                aiMonthlyQuotaOverride:
                  program.aiMonthlyQuotaOverride !== null && program.aiMonthlyQuotaOverride !== undefined
                    ? String(program.aiMonthlyQuotaOverride)
                    : '',
                invitePaused: program.invitePaused,
                aiPaused: program.aiPaused,
                note: '',
              }
              const badge = STATUS_LABELS[program.approvalStatus] || {
                label: program.approvalStatus,
                className: 'bg-slate-100 text-slate-700 border-slate-200',
              }
              const isBusy = busyProgramId === program.programId
              const seatPct =
                program.seatLimit > 0
                  ? Math.min(100, Math.round((program.activeParticipants / program.seatLimit) * 100))
                  : 100
              const effectiveAiQuota =
                program.aiMonthlyQuotaOverride !== null && program.aiMonthlyQuotaOverride !== undefined
                  ? program.aiMonthlyQuotaOverride
                  : (limits?.b2bAiMonthlyPilotQuota ?? 30)

              return (
                <article
                  key={program.programId}
                  className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-4"
                >
                  <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-950">{program.programName}</h3>
                        <span className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}>
                          {badge.label}
                        </span>
                        {program.autoKybStatus && (
                          <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600">
                            KYB: {program.autoKybStatus}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">
                        {program.companyName}
                        {program.cnpj ? ` · CNPJ ${program.cnpj}` : ''}
                        {program.city ? ` · ${program.city}/${program.state || ''}` : ''}
                        {program.inviteCode ? ` · Código ${program.inviteCode}` : ''}
                      </p>
                      {program.reviewNote && (
                        <p className="text-xs text-slate-500">Última nota: {program.reviewNote}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-4 text-xs">
                      <div className="min-w-44 rounded-xl border border-slate-200 bg-white px-3 py-2">
                        <div className="flex justify-between font-semibold text-slate-700">
                          <span>Vagas em uso</span>
                          <span>
                            {program.activeParticipants} / {program.seatLimit}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                          <div
                            className={`h-full rounded-full ${seatPct >= 90 ? 'bg-amber-500' : 'bg-[#00A884]'}`}
                            style={{ width: `${seatPct}%` }}
                          />
                        </div>
                      </div>
                      <div className="min-w-40 rounded-xl border border-slate-200 bg-white px-3 py-2">
                        <span className="block font-semibold text-slate-700">IA no mês</span>
                        <span className="mt-1 block text-sm font-bold text-slate-900">
                          {program.aiMonthlyUsed ?? 0} / {effectiveAiQuota}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {program.aiMonthlyQuotaOverride !== null && program.aiMonthlyQuotaOverride !== undefined
                            ? 'Cota individual'
                            : 'Padrão global'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {program.approvalStatus !== 'REJECTED' && (
                    <div className="grid grid-cols-1 gap-3 border-t border-slate-200/80 pt-3 md:grid-cols-2 xl:grid-cols-5 xl:items-end">
                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Limite de pacientes</span>
                        <input
                          type="number"
                          min={1}
                          max={10000}
                          value={draft.seatLimit}
                          onChange={(e) => updateDraft(program.programId, { seatLimit: e.target.value })}
                          className={inputClass}
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Cota mensal IA (vazio = global)</span>
                        <input
                          type="number"
                          min={0}
                          max={100000}
                          placeholder={`Global (${limits?.b2bAiMonthlyPilotQuota ?? 30})`}
                          value={draft.aiMonthlyQuotaOverride}
                          onChange={(e) =>
                            updateDraft(program.programId, { aiMonthlyQuotaOverride: e.target.value })
                          }
                          className={inputClass}
                        />
                      </label>

                      <div className="flex flex-col gap-2 py-1 text-xs font-medium text-slate-700">
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={draft.invitePaused}
                            onChange={(e) =>
                              updateDraft(program.programId, { invitePaused: e.target.checked })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#007A60]"
                          />
                          Pausar novos convites
                        </label>
                        <label className="inline-flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={draft.aiPaused}
                            onChange={(e) =>
                              updateDraft(program.programId, { aiPaused: e.target.checked })
                            }
                            className="h-4 w-4 rounded border-slate-300 text-[#007A60]"
                          />
                          Pausar Recepcionista IA
                        </label>
                      </div>

                      <label className="block space-y-1">
                        <span className="text-xs font-semibold text-slate-700">Nota / motivo (obrig. p/ suspender)</span>
                        <input
                          type="text"
                          maxLength={600}
                          placeholder="Justificativa opcional ou motivo KYB"
                          value={draft.note}
                          onChange={(e) => updateDraft(program.programId, { note: e.target.value })}
                          className={inputClass}
                        />
                      </label>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void runProgramAction(program, 'update_limits')}
                          className={primaryBtn}
                        >
                          <Save size={15} />
                          Salvar limites
                        </button>

                        {program.approvalStatus === 'PENDING_REVIEW' && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void runProgramAction(program, 'approve')}
                              className={secondaryBtn}
                            >
                              Aprovar KYB
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void runProgramAction(program, 'request_changes')}
                              className={secondaryBtn}
                            >
                              Pedir ajustes
                            </button>
                          </>
                        )}

                        {program.approvalStatus === 'APPROVED' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void runProgramAction(program, 'suspend')}
                            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"
                          >
                            Suspender
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
