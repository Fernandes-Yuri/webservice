'use client'

/**
 * Painel analítico do produto (D-WS1 / D50).
 *
 * O browser fala apenas com as rotas autenticadas do portal. SERVICE_TOKEN e
 * demais credenciais continuam restritos ao servidor. Os gráficos usam apenas
 * agregados devolvidos pelo gateway e respeitam buckets suprimidos por
 * k-anonimato. Espaços de séries ainda indisponíveis são estados vazios reais,
 * nunca dados demonstrativos.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  Bell,
  CalendarDays,
  DatabaseZap,
  Info,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react'
import type {
  ActiveUsersMetrics,
  EngagementMetrics,
  FeatureUsageMetrics,
  NotificationsMetrics,
} from '@/lib/gateway'

async function adminFetch<T>(path: string): Promise<T> {
  const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
  const response = await fetch(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  })
  const data = await response.json()
  if (!response.ok || !data.success) {
    throw new Error(data.message || `Falha ao carregar (${response.status}).`)
  }
  return data as T
}

type MetricKey = 'ativos' | 'engajamento' | 'notificacoes' | 'uso'
type LoadingState = Partial<Record<MetricKey, boolean>>
type ErrorState = Partial<Record<MetricKey, string | null>>
type Period = 7 | 30 | 90
type ChartItem = { label: string; value: number | null }

const CHART_COLORS = ['#00A884', '#2F80ED', '#F59E0B', '#8B5CF6', '#14B8A6', '#64748B']

const actionLabels: Record<string, string> = {
  medication: 'Medicações',
  medications: 'Medicações',
  hydration: 'Hidratação',
  water: 'Hidratação',
  steps: 'Passos',
  exams: 'Exames',
  vital_signs: 'Sinais vitais',
  blood_pressure: 'Pressão arterial',
  glucose: 'Glicemia',
  weight: 'Peso',
  voice: 'Assistente de voz',
}

const channelLabels: Record<string, string> = {
  app: 'Aplicativo',
  push: 'Notificação push',
  whatsapp: 'WhatsApp (encerrado)',
  voice: 'Voz',
  manual: 'Registro manual',
}

function humanize(value: string, dictionary: Record<string, string>) {
  const normalized = value.trim().toLowerCase()
  return dictionary[normalized] || value.replaceAll('_', ' ')
}

function formatNumber(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('pt-BR').format(value)
}

function formatPercent(value: number | null | undefined) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return new Intl.NumberFormat('pt-BR', {
    style: 'percent',
    maximumFractionDigits: 1,
  }).format(value)
}

export default function MetricsPanel() {
  const [period, setPeriod] = useState<Period>(30)
  const [activeUsers, setActiveUsers] = useState<ActiveUsersMetrics | null>(null)
  const [engagement, setEngagement] = useState<EngagementMetrics | null>(null)
  const [notifications, setNotifications] = useState<NotificationsMetrics | null>(null)
  const [featureUsage, setFeatureUsage] = useState<FeatureUsageMetrics | null>(null)
  const [loading, setLoading] = useState<LoadingState>({})
  const [errors, setErrors] = useState<ErrorState>({})
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)

  const loadMetrics = useCallback(async () => {
    const requests: Array<[MetricKey, () => Promise<void>]> = [
      [
        'ativos',
        async () => {
          setActiveUsers(
            await adminFetch<ActiveUsersMetrics>(`/api/admin/metrics/active-users?days=${period}`)
          )
        },
      ],
      [
        'engajamento',
        async () => setEngagement(await adminFetch<EngagementMetrics>('/api/admin/metrics/engagement')),
      ],
      [
        'notificacoes',
        async () =>
          setNotifications(await adminFetch<NotificationsMetrics>('/api/admin/metrics/notifications')),
      ],
      [
        'uso',
        async () => {
          setFeatureUsage(
            await adminFetch<FeatureUsageMetrics>(`/api/admin/metrics/feature-usage?days=${period}`)
          )
        },
      ],
    ]

    setLoading(Object.fromEntries(requests.map(([key]) => [key, true])) as LoadingState)
    setErrors({})

    await Promise.allSettled(
      requests.map(async ([key, request]) => {
        try {
          await request()
        } catch (error) {
          setErrors((current) => ({
            ...current,
            [key]: error instanceof Error ? error.message.slice(0, 120) : 'Falha ao carregar.',
          }))
        } finally {
          setLoading((current) => ({ ...current, [key]: false }))
        }
      })
    )
    setLastUpdated(new Date())
  }, [period])

  useEffect(() => {
    const timer = setTimeout(() => void loadMetrics(), 0)
    return () => clearTimeout(timer)
  }, [loadMetrics])

  const activeRate = activeUsers?.totalUsers
    ? activeUsers.activeUsers / activeUsers.totalUsers
    : null
  const totalActions = featureUsage?.topActions.reduce(
    (total, item) => total + (item.total ?? 0),
    0
  )
  const sevenDayStreak = engagement?.streakDistribution.find(
    (item) => item.faixa === '7+'
  )?.usuarios

  const streakItems = useMemo<ChartItem[]>(
    () =>
      (engagement?.streakDistribution ?? []).map((item) => ({
        label: item.faixa,
        value: item.usuarios,
      })),
    [engagement]
  )
  const levelItems = useMemo<ChartItem[]>(
    () =>
      (engagement?.levelDistribution ?? []).map((item) => ({
        label: item.faixa,
        value: item.usuarios,
      })),
    [engagement]
  )
  const featureItems = useMemo<ChartItem[]>(
    () =>
      (featureUsage?.topActions ?? []).map((item) => ({
        label: humanize(item.action, actionLabels),
        value: item.total,
      })),
    [featureUsage]
  )
  const channelItems = useMemo<ChartItem[]>(
    () =>
      (notifications?.actionsByChannel ?? []).map((item) => ({
        label: humanize(item.channel, channelLabels),
        value: item.total,
      })),
    [notifications]
  )

  const isRefreshing = Object.values(loading).some(Boolean)

  return (
    <section className="space-y-5" aria-labelledby="analytics-title">
      <div className="analytics-toolbar">
        <div>
          <div className="flex items-center gap-2 text-sm font-semibold text-[#007A60]">
            <Sparkles size={16} aria-hidden="true" />
            Visão geral do produto
          </div>
          <h2 id="analytics-title" className="mt-1 text-xl font-bold tracking-tight text-slate-950">
            Acompanhamento de usuários
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Indicadores agregados de adoção, engajamento e uso. Nenhum dado individual é exibido.
          </p>
        </div>

        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <div className="period-switcher" aria-label="Período de análise">
            {([7, 30, 90] as Period[]).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setPeriod(option)}
                className={period === option ? 'is-active' : ''}
                aria-pressed={period === option}
              >
                {option} dias
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void loadMetrics()}
            disabled={isRefreshing}
            className="secondary-button"
          >
            <RefreshCw size={16} className={isRefreshing ? 'animate-spin' : ''} />
            Atualizar
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays size={14} /> Janela de {period} dias
        </span>
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={14} /> Privacidade por agregação e k-anonimato
        </span>
        {lastUpdated && (
          <span>Atualizado às {lastUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Usuários ativos"
          value={loading.ativos ? null : formatNumber(activeUsers?.activeUsers)}
          detail={activeUsers ? `${formatNumber(activeUsers.totalUsers)} cadastrados` : 'Base agregada do produto'}
          badge={activeRate === null ? undefined : formatPercent(activeRate)}
          icon={<Users size={20} />}
          tone="emerald"
          error={errors.ativos}
        />
        <KpiCard
          label="Taxa de atividade"
          value={loading.ativos ? null : formatPercent(activeRate)}
          detail={`Ativos nos últimos ${period} dias`}
          icon={<Activity size={20} />}
          tone="blue"
          error={errors.ativos}
        />
        <KpiCard
          label="Opt-in de notificações"
          value={loading.notificacoes ? null : formatPercent(notifications?.optInRate)}
          detail={notifications ? `${formatNumber(notifications.notificationsEnabled)} usuários habilitados` : 'Permissão de contato'}
          icon={<Bell size={20} />}
          tone="amber"
          error={errors.notificacoes}
        />
        <KpiCard
          label="Ações registradas"
          value={loading.uso ? null : formatNumber(totalActions)}
          detail={`Eventos nos últimos ${period} dias`}
          icon={<BarChart3 size={20} />}
          tone="violet"
          error={errors.uso}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="surface-card xl:col-span-8">
          <ChartHeader
            title="Evolução de usuários ativos"
            subtitle="Série diária para análise de tendência e sazonalidade"
            icon={<TrendingUp size={18} />}
          />
          <TimeSeriesPlaceholder period={period} />
        </div>

        <div className="surface-card xl:col-span-4">
          <ChartHeader
            title="Cobertura da base"
            subtitle="Usuários ativos sobre o total cadastrado"
            icon={<Activity size={18} />}
          />
          <RadialMetric
            value={activeRate}
            loading={loading.ativos}
            error={errors.ativos}
            centerLabel="ativos"
          />
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
            <MiniStat label="Base total" value={formatNumber(activeUsers?.totalUsers)} />
            <MiniStat label="Ativos" value={formatNumber(activeUsers?.activeUsers)} />
          </div>
        </div>

        <div className="surface-card xl:col-span-7">
          <ChartHeader
            title="Funcionalidades mais usadas"
            subtitle={`Volume de ações no período de ${period} dias`}
            icon={<BarChart3 size={18} />}
          />
          <HorizontalBars items={featureItems} loading={loading.uso} error={errors.uso} />
        </div>

        <div className="surface-card xl:col-span-5">
          <ChartHeader
            title="Ações por canal"
            subtitle="Distribuição dos pontos de contato"
            icon={<Bell size={18} />}
          />
          <DonutChart items={channelItems} loading={loading.notificacoes} error={errors.notificacoes} />
        </div>

        <div className="surface-card xl:col-span-6">
          <ChartHeader
            title="Consistência de uso"
            subtitle="Distribuição por sequência de dias"
            icon={<TrendingUp size={18} />}
            trailing={sevenDayStreak === null || sevenDayStreak === undefined ? undefined : `${formatNumber(sevenDayStreak)} com 7+ dias`}
          />
          <ColumnChart items={streakItems} loading={loading.engajamento} error={errors.engajamento} />
        </div>

        <div className="surface-card xl:col-span-6">
          <ChartHeader
            title="Níveis de engajamento"
            subtitle="Distribuição atual da comunidade"
            icon={<ArrowUpRight size={18} />}
          />
          <ColumnChart items={levelItems} loading={loading.engajamento} error={errors.engajamento} />
        </div>
      </div>

      <div className="data-boundary-note">
        <DatabaseZap size={18} aria-hidden="true" />
        <div>
          <strong>Pronto para novas séries do backend.</strong>
          <span>
            O gráfico de evolução já possui layout, eixos, responsividade e estado vazio. Quando a API entregar os buckets diários, o front-end poderá conectá-los sem expor credenciais ou dados pessoais.
          </span>
        </div>
      </div>
    </section>
  )
}

function KpiCard({
  label,
  value,
  detail,
  badge,
  icon,
  tone,
  error,
}: {
  label: string
  value: string | null
  detail: string
  badge?: string
  icon: React.ReactNode
  tone: 'emerald' | 'blue' | 'amber' | 'violet'
  error?: string | null
}) {
  return (
    <article className="metric-card">
      <div className={`metric-icon metric-icon-${tone}`}>{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500">{label}</p>
          {badge && <span className="metric-badge">{badge}</span>}
        </div>
        {error ? (
          <div className="mt-3 flex items-center gap-2 text-sm font-medium text-amber-700">
            <AlertTriangle size={16} /> Indisponível
          </div>
        ) : value === null ? (
          <div className="mt-3 h-8 w-24 animate-pulse rounded-lg bg-slate-100" />
        ) : (
          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">{value}</p>
        )}
        <p className="mt-1 truncate text-xs text-slate-500">{detail}</p>
      </div>
    </article>
  )
}

function ChartHeader({
  title,
  subtitle,
  icon,
  trailing,
}: {
  title: string
  subtitle: string
  icon: React.ReactNode
  trailing?: string
}) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <div className="chart-title-icon">{icon}</div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>
      {trailing && <span className="metric-badge whitespace-nowrap">{trailing}</span>}
    </div>
  )
}

function TimeSeriesPlaceholder({ period }: { period: Period }) {
  return (
    <div className="time-series-placeholder" role="img" aria-label="Série temporal ainda sem dados">
      <div className="chart-y-labels" aria-hidden="true">
        <span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0</span>
      </div>
      <div className="chart-grid-area">
        <div className="empty-chart-message">
          <div className="empty-chart-icon"><DatabaseZap size={20} /></div>
          <strong>Série temporal aguardando dados</strong>
          <span>A API atual entrega o total do período, mas ainda não os pontos diários.</span>
        </div>
        <div className="chart-x-labels" aria-hidden="true">
          <span>{period} dias atrás</span><span>Hoje</span>
        </div>
      </div>
    </div>
  )
}

function RadialMetric({
  value,
  loading,
  error,
  centerLabel,
}: {
  value: number | null
  loading?: boolean
  error?: string | null
  centerLabel: string
}) {
  const safeValue = Math.max(0, Math.min(1, value ?? 0))
  return (
    <div className="flex min-h-52 items-center justify-center">
      {error ? (
        <EmptyState label="Dados indisponíveis" />
      ) : loading ? (
        <div className="h-36 w-36 animate-pulse rounded-full bg-slate-100" />
      ) : (
        <div
          className="radial-metric"
          style={{ '--metric-value': `${safeValue * 360}deg` } as React.CSSProperties}
          aria-label={`${formatPercent(value)} ${centerLabel}`}
        >
          <div>
            <strong>{formatPercent(value)}</strong>
            <span>{centerLabel}</span>
          </div>
        </div>
      )}
    </div>
  )
}

function HorizontalBars({ items, loading, error }: { items: ChartItem[]; loading?: boolean; error?: string | null }) {
  const numericItems = items.filter((item) => item.value !== null)
  const max = Math.max(...numericItems.map((item) => item.value ?? 0), 1)
  if (loading) return <ChartSkeleton />
  if (error) return <EmptyState label="Não foi possível carregar este gráfico" />
  if (!items.length) return <EmptyState label="Nenhuma ação agregada no período" />

  return (
    <div className="space-y-4">
      {items.slice(0, 7).map((item, index) => {
        const width = item.value === null ? 0 : Math.max(4, ((item.value ?? 0) / max) * 100)
        return (
          <div key={`${item.label}-${index}`}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
              <span className="truncate font-medium text-slate-700">{item.label}</span>
              <span className="font-semibold tabular-nums text-slate-900">
                {item.value === null ? 'Protegido' : formatNumber(item.value)}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#00A884] to-[#53D8BA] transition-[width] duration-700"
                style={{ width: `${width}%` }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

function DonutChart({ items, loading, error }: { items: ChartItem[]; loading?: boolean; error?: string | null }) {
  const visible = items.filter((item): item is { label: string; value: number } => item.value !== null && item.value > 0)
  const total = visible.reduce((sum, item) => sum + item.value, 0)
  const gradient = visible.reduce(
    (result, item, index) => {
      const end = result.cursor + (item.value / total) * 100
      return {
        cursor: end,
        parts: [
          ...result.parts,
          `${CHART_COLORS[index % CHART_COLORS.length]} ${result.cursor}% ${end}%`,
        ],
      }
    },
    { cursor: 0, parts: [] as string[] }
  ).parts.join(', ')

  if (loading) return <ChartSkeleton />
  if (error) return <EmptyState label="Não foi possível carregar este gráfico" />
  if (!visible.length) return <EmptyState label="Nenhum canal agregado disponível" />

  return (
    <div className="grid min-h-64 grid-cols-1 items-center gap-5 sm:grid-cols-[180px_1fr] xl:grid-cols-1 2xl:grid-cols-[180px_1fr]">
      <div
        className="donut-chart"
        style={{ background: `conic-gradient(${gradient})` }}
        role="img"
        aria-label={`Distribuição de ${formatNumber(total)} ações por canal`}
      >
        <div><strong>{formatNumber(total)}</strong><span>ações</span></div>
      </div>
      <div className="space-y-2.5">
        {visible.slice(0, 6).map((item, index) => (
          <div key={`${item.label}-${index}`} className="flex items-center justify-between gap-3 text-xs">
            <span className="flex min-w-0 items-center gap-2 text-slate-600">
              <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} />
              <span className="truncate">{item.label}</span>
            </span>
            <strong className="tabular-nums text-slate-900">{formatNumber(item.value)}</strong>
          </div>
        ))}
        {items.some((item) => item.value === null) && (
          <div className="flex items-center gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-400">
            <ShieldCheck size={13} /> Outros buckets protegidos por privacidade
          </div>
        )}
      </div>
    </div>
  )
}

function ColumnChart({ items, loading, error }: { items: ChartItem[]; loading?: boolean; error?: string | null }) {
  const max = Math.max(...items.map((item) => item.value ?? 0), 1)
  if (loading) return <ChartSkeleton />
  if (error) return <EmptyState label="Não foi possível carregar este gráfico" />
  if (!items.length) return <EmptyState label="Distribuição ainda sem dados" />

  return (
    <div className="column-chart" role="img" aria-label="Gráfico de distribuição">
      {items.map((item, index) => {
        const height = item.value === null ? 8 : Math.max(10, ((item.value ?? 0) / max) * 100)
        return (
          <div className="column-chart-item" key={`${item.label}-${index}`}>
            <span className="column-value">{item.value === null ? '—' : formatNumber(item.value)}</span>
            <div className="column-track">
              <div className="column-fill" style={{ height: `${height}%`, background: CHART_COLORS[index % CHART_COLORS.length] }} />
            </div>
            <span className="column-label" title={item.label}>{item.label}</span>
          </div>
        )
      })}
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-slate-500">{label}</p><p className="mt-1 text-lg font-bold text-slate-900">{value}</p></div>
}

function ChartSkeleton() {
  return <div className="min-h-52 animate-pulse rounded-xl bg-gradient-to-b from-slate-50 to-slate-100" />
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-6 text-center">
      <Info size={20} className="text-slate-400" />
      <span className="text-sm font-medium text-slate-500">{label}</span>
    </div>
  )
}
