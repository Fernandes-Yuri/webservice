'use client'

import { CalendarDays, Droplets, Footprints, Route, ShieldCheck, Timer } from 'lucide-react'

interface StepsDay {
  date: string
  steps: number
  activeMinutes: number
  distanceMeters: number
}

interface HydrationDay {
  date: string
  totalMl: number
}

interface ParticipantSummary {
  periodDays?: number
  periodEnd?: string | null
  sharedCategories?: string[]
  stepsSection?: {
    averageSteps?: number
    daysRecorded?: number
    days?: StepsDay[]
  } | null
  hydrationSection?: {
    averageMl?: number
    daysRecorded?: number
    days?: HydrationDay[]
  } | null
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

function readSummary(value: unknown): ParticipantSummary | null {
  const root = asRecord(value)
  if (!root) return null
  return (asRecord(root.summary) || root) as ParticipantSummary
}

function average(values: number[]): number {
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : 0
}

function formatNumber(value: number, maximumFractionDigits = 0): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits }).format(value)
}

function formatDistance(meters: number): string {
  return meters >= 1000
    ? `${formatNumber(meters / 1000, 1)} km`
    : `${formatNumber(meters)} m`
}

function formatDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number)
  if (!year || !month || !day) return value
  return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(
    new Date(year, month - 1, day),
  )
}

function KpiCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string
  value: string
  detail: string
  icon: typeof Footprints
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
      <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <span className="grid h-7 w-7 place-items-center rounded-lg bg-[var(--partner-primary-soft)] text-[var(--partner-primary)]">
          <Icon size={16} aria-hidden="true" />
        </span>
        {label}
      </div>
      <p className="mt-2 text-xl font-bold text-slate-900">{value}</p>
      <p className="mt-0.5 text-[11px] text-slate-500">{detail}</p>
    </div>
  )
}

export default function PartnerSummaryKpis({
  data,
  selectedDays,
  onDaysChange,
}: {
  data: unknown
  selectedDays: number
  onDaysChange: (days: number) => void
}) {
  const summary = readSummary(data)
  if (!summary) return null

  const stepsDays = summary.stepsSection?.days || []
  const hydrationDays = summary.hydrationSection?.days || []
  const averageSteps = summary.stepsSection?.averageSteps ?? average(stepsDays.map((day) => day.steps))
  const averageActiveMinutes = average(stepsDays.map((day) => day.activeMinutes))
  const averageDistance = average(stepsDays.map((day) => day.distanceMeters))
  const averageHydration =
    summary.hydrationSection?.averageMl ?? average(hydrationDays.map((day) => day.totalMl))
  const hasSteps = !!summary.stepsSection
  const hasHydration = !!summary.hydrationSection
  const hasMetrics = hasSteps || hasHydration
  const recordedDays = Math.max(
    summary.stepsSection?.daysRecorded || 0,
    summary.hydrationSection?.daysRecorded || 0,
  )

  return (
    <section aria-labelledby="shared-kpis-title" className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 id="shared-kpis-title" className="text-sm font-bold text-slate-900">
              Indicadores compartilhados
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-semibold text-emerald-700">
              <ShieldCheck size={12} aria-hidden="true" />
              Autorizado pelo paciente
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Médias calculadas somente nos dias com registro.
          </p>
        </div>
        <div className="flex items-center gap-1" aria-label="Período dos indicadores">
          {[7, 14, 30].map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => onDaysChange(days)}
              aria-pressed={selectedDays === days}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                selectedDays === days
                  ? 'bg-[var(--partner-primary)] text-[var(--partner-primary-fg)]'
                  : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {days} dias
            </button>
          ))}
        </div>
      </div>

      {hasMetrics ? (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 xl:grid-cols-4">
            {hasSteps && (
              <>
                <KpiCard
                  label="Passos por dia"
                  value={formatNumber(averageSteps)}
                  detail={`${summary.stepsSection?.daysRecorded || stepsDays.length} dias com registro`}
                  icon={Footprints}
                />
                <KpiCard
                  label="Minutos ativos por dia"
                  value={`${formatNumber(averageActiveMinutes)} min`}
                  detail="Média no período"
                  icon={Timer}
                />
                <KpiCard
                  label="Distância por dia"
                  value={formatDistance(averageDistance)}
                  detail="Média no período"
                  icon={Route}
                />
              </>
            )}
            {hasHydration && (
              <KpiCard
                label="Água por dia"
                value={`${formatNumber(averageHydration)} ml`}
                detail={`${summary.hydrationSection?.daysRecorded || hydrationDays.length} dias com registro`}
                icon={Droplets}
              />
            )}
          </div>

          <details className="group mt-3 rounded-xl border border-slate-200">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-xs font-semibold text-slate-700 [&::-webkit-details-marker]:hidden">
              <CalendarDays size={15} className="text-[var(--partner-primary)]" aria-hidden="true" />
              Ver histórico diário
              <span className="ml-auto text-[11px] font-normal text-slate-500">
                {recordedDays} dias com registro
              </span>
            </summary>
            <div className="max-h-52 overflow-y-auto border-t border-slate-100 px-3 py-2">
              {[...stepsDays]
                .sort((a, b) => b.date.localeCompare(a.date))
                .map((day) => (
                  <div key={day.date} className="grid grid-cols-4 gap-2 border-b border-slate-100 py-2 text-xs last:border-0">
                    <span className="font-semibold text-slate-700">{formatDate(day.date)}</span>
                    <span>{formatNumber(day.steps)} passos</span>
                    <span>{formatNumber(day.activeMinutes)} min ativos</span>
                    <span>{formatDistance(day.distanceMeters)}</span>
                  </div>
                ))}
              {!stepsDays.length &&
                [...hydrationDays]
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((day) => (
                    <div key={day.date} className="flex justify-between border-b border-slate-100 py-2 text-xs last:border-0">
                      <span className="font-semibold text-slate-700">{formatDate(day.date)}</span>
                      <span>{formatNumber(day.totalMl)} ml de água</span>
                    </div>
                  ))}
            </div>
          </details>
        </>
      ) : (
        <p className="mt-4 rounded-xl bg-slate-50 px-3 py-4 text-sm text-slate-500">
          Nenhum indicador foi compartilhado para este período.
        </p>
      )}
    </section>
  )
}
