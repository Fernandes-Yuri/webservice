'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Droplets,
  Footprints,
  HeartPulse,
  RefreshCw,
  Route,
  ShieldCheck,
  Timer,
  Weight,
} from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'

interface StepsDay {
  steps?: number
  activeMinutes?: number
  distanceMeters?: number
}

interface VitalRecord {
  measuredAt?: string
  systolicPressure?: number | null
  diastolicPressure?: number | null
  heartRate?: number | null
  glucoseLevel?: number | null
  oxygenSaturation?: number | null
}

interface BiometryRecord {
  measuredAt?: string
  weightKg?: number | null
  imc?: number | null
}

interface ParticipantSummary {
  availableDetails?: string[]
  stepsSection?: {
    averageSteps?: number
    daysRecorded?: number
    days?: StepsDay[]
  } | null
  hydrationSection?: {
    averageMl?: number
    daysRecorded?: number
  } | null
  medicationsSection?: {
    userConfirmationsInPeriod?: number
  } | null
  authorizedRecordsSection?: {
    records?: VitalRecord[]
    biometries?: BiometryRecord[]
  } | null
}

interface SummaryResponse {
  summary?: ParticipantSummary | null
}

const REFRESH_INTERVAL_MS = 15000

function average(values: Array<number | undefined>): number {
  const valid = values.filter((value): value is number => Number.isFinite(value))
  return valid.length ? valid.reduce((total, value) => total + value, 0) / valid.length : 0
}

function number(value: number, digits = 0): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: digits }).format(value)
}

function distance(meters: number): string {
  return meters >= 1000 ? `${number(meters / 1000, 1)} km` : `${number(meters)} m`
}

function latest<T extends { measuredAt?: string }>(items: T[] | undefined): T | null {
  return [...(items || [])].sort((a, b) =>
    (b.measuredAt || '').localeCompare(a.measuredAt || ''),
  )[0] || null
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Activity
  label: string
  value: string
}) {
  return (
    <div className="rounded-xl border border-white/15 bg-white/10 px-2.5 py-2">
      <div className="flex items-center gap-1.5 text-[10px] font-medium text-white/70">
        <Icon size={12} aria-hidden="true" />
        {label}
      </div>
      <p className="mt-1 text-sm font-bold text-white">{value}</p>
    </div>
  )
}

export default function PartnerCallHealthOverlay({
  patientId,
  active,
}: {
  patientId: string
  active: boolean
}) {
  const [days, setDays] = useState(7)
  const [summary, setSummary] = useState<ParticipantSummary | null>(null)
  const [collapsed, setCollapsed] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const requestSequence = useRef(0)

  const loadSummary = useCallback(async () => {
    if (!active || !patientId) return
    setRefreshing(true)
    const sequence = ++requestSequence.current
    try {
      const encodedPatientId = encodeURIComponent(patientId)
      const base = await partnerApiFetch<SummaryResponse>(
        `/api/parceiro/participants/${encodedPatientId}/summary?days=${days}`,
      )
      const baseSummary = base.summary || null
      if (!baseSummary) {
        if (sequence === requestSequence.current) setSummary(null)
        return
      }
      const allowedDetails = (baseSummary.availableDetails || []).filter((category) =>
        category === 'medications' || category === 'authorized_records',
      )
      const details = await Promise.all(
        allowedDetails.map((category) =>
          partnerApiFetch<SummaryResponse>(
            `/api/parceiro/participants/${encodedPatientId}/summary?days=${days}&detailCategory=${category}`,
          ).catch(() => null),
        ),
      )
      if (sequence !== requestSequence.current) return
      const merged = details.reduce<ParticipantSummary>((current, response) => {
        const detail = response?.summary
        if (!detail) return current
        return {
          ...current,
          medicationsSection: detail.medicationsSection || current.medicationsSection,
          authorizedRecordsSection:
            detail.authorizedRecordsSection || current.authorizedRecordsSection,
        }
      }, baseSummary)
      setSummary(merged)
      setUpdatedAt(new Date())
    } catch {
      // Mantém a última leitura durante falhas transitórias da chamada.
    } finally {
      if (sequence === requestSequence.current) setRefreshing(false)
    }
  }, [active, days, patientId])

  useEffect(() => {
    if (!active || !patientId) {
      requestSequence.current += 1
      return
    }
    void Promise.resolve().then(() => void loadSummary())
    const interval = window.setInterval(() => void loadSummary(), REFRESH_INTERVAL_MS)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void loadSummary()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVisibility)
      requestSequence.current += 1
    }
  }, [active, patientId, loadSummary])

  if (!active || !patientId) return null

  const stepsDays = summary?.stepsSection?.days || []
  const activeMinutes = average(stepsDays.map((day) => day.activeMinutes))
  const averageDistance = average(stepsDays.map((day) => day.distanceMeters))
  const vital = latest(summary?.authorizedRecordsSection?.records)
  const biometry = latest(summary?.authorizedRecordsSection?.biometries)
  const metrics: Array<{ icon: typeof Activity; label: string; value: string }> = []

  if (summary?.stepsSection) {
    metrics.push(
      {
        icon: Footprints,
        label: 'Passos/dia',
        value: number(summary.stepsSection.averageSteps || average(stepsDays.map((day) => day.steps))),
      },
      { icon: Timer, label: 'Ativos/dia', value: `${number(activeMinutes)} min` },
      { icon: Route, label: 'Distância/dia', value: distance(averageDistance) },
    )
  }
  if (summary?.hydrationSection) {
    metrics.push({
      icon: Droplets,
      label: 'Água/dia',
      value: `${number(summary.hydrationSection.averageMl || 0)} ml`,
    })
  }
  if (vital?.systolicPressure != null || vital?.diastolicPressure != null) {
    metrics.push({
      icon: HeartPulse,
      label: 'Pressão arterial',
      value: `${vital.systolicPressure ?? '--'}/${vital.diastolicPressure ?? '--'} mmHg`,
    })
  }
  if (vital?.heartRate != null) {
    metrics.push({ icon: Activity, label: 'Frequência', value: `${vital.heartRate} bpm` })
  }
  if (vital?.glucoseLevel != null) {
    metrics.push({ icon: Activity, label: 'Glicemia', value: `${vital.glucoseLevel} mg/dL` })
  }
  if (vital?.oxygenSaturation != null) {
    metrics.push({
      icon: Activity,
      label: 'Oxigenação',
      value: `${number(vital.oxygenSaturation)}%`,
    })
  }
  if (biometry?.weightKg != null) {
    metrics.push({
      icon: Weight,
      label: biometry.imc != null ? `Peso · IMC ${number(biometry.imc, 1)}` : 'Peso',
      value: `${number(biometry.weightKg, 1)} kg`,
    })
  }
  if (summary?.medicationsSection) {
    metrics.push({
      icon: ShieldCheck,
      label: 'Lembretes confirmados',
      value: number(summary.medicationsSection.userConfirmationsInPeriod || 0),
    })
  }

  return (
    <aside className="absolute right-3 top-3 z-20 w-[min(22rem,calc(100%-1.5rem))] rounded-2xl border border-white/20 bg-slate-950/65 p-3 text-white shadow-2xl backdrop-blur-md">
      <div className="flex items-center gap-2">
        <ShieldCheck size={15} className="text-emerald-300" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold">Dados autorizados pelo paciente</p>
          <p className="text-[10px] text-white/60">
            {updatedAt
              ? `Atualizado às ${updatedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`
              : 'Carregando indicadores...'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadSummary()}
          className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
          aria-label="Atualizar indicadores"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin' : ''} />
        </button>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          className="rounded-lg p-1.5 text-white/75 hover:bg-white/10 hover:text-white"
          aria-label={collapsed ? 'Mostrar indicadores' : 'Ocultar indicadores'}
        >
          {collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
        </button>
      </div>

      {!collapsed && (
        <div className="mt-3">
          <div className="mb-2 flex gap-1">
            {[7, 14, 30].map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setDays(period)}
                aria-pressed={days === period}
                className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                  days === period ? 'bg-white text-slate-900' : 'bg-white/10 text-white/75'
                }`}
              >
                {period} dias
              </button>
            ))}
          </div>
          {metrics.length ? (
            <div className="grid grid-cols-2 gap-2" aria-live="polite">
              {metrics.map((metric) => (
                <Metric key={metric.label} {...metric} />
              ))}
            </div>
          ) : (
            <p className="rounded-xl bg-white/10 px-3 py-2 text-xs text-white/70">
              Nenhum indicador autorizado disponível neste período.
            </p>
          )}
        </div>
      )}
    </aside>
  )
}
