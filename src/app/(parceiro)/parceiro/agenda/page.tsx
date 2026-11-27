'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { Calendar, Check, X, CheckCheck, Video, RefreshCw, AlertCircle } from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'

interface AppointmentItem {
  appointmentId: string
  patientUserId: string
  patientName?: string | null
  modality: string
  requestedSlotText?: string | null
  requestedPeriod?: string | null
  scheduledAt?: string | null
  patientNote?: string | null
  partnerNote?: string | null
  status: string
}

const MODALITY_LABELS: Record<string, string> = {
  IN_PERSON: 'Presencial',
  REMOTE: 'Teleconsulta (Remoto)',
}

const STATUS_LABELS: Record<string, string> = {
  REQUESTED: 'Solicitado',
  CONFIRMED: 'Confirmado',
  RESCHEDULE_REQUESTED: 'Reagendamento',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
}

const STATUS_BADGE_CLASSES: Record<string, string> = {
  REQUESTED: 'bg-amber-100 text-amber-800',
  CONFIRMED: 'bg-emerald-100 text-emerald-800',
  RESCHEDULE_REQUESTED: 'bg-sky-100 text-sky-800',
  COMPLETED: 'bg-slate-100 text-slate-700',
  CANCELLED: 'bg-red-100 text-red-700',
}

function getSafePatientName(appt: AppointmentItem): string {
  const name = appt.patientName?.trim()
  return name && name.length > 0 ? name : 'Participante'
}

function formatScheduledAt(iso?: string | null): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatAppointmentTime(appt: AppointmentItem): string {
  const formatted = formatScheduledAt(appt.scheduledAt)
  if (formatted) return formatted
  if (appt.requestedSlotText?.trim()) return appt.requestedSlotText.trim()
  if (appt.requestedPeriod?.trim()) return appt.requestedPeriod.trim()
  return 'A combinar'
}

function getModalityLabel(modality: string): string {
  return MODALITY_LABELS[modality] ?? modality
}

function getStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status
}

function PartnerAgendaContent() {
  const searchParams = useSearchParams()
  const modalityQuery = searchParams.get('modality')
  const defaultModality =
    modalityQuery === 'REMOTE' || modalityQuery === 'IN_PERSON' ? modalityQuery : 'ALL'

  const [appointments, setAppointments] = useState<AppointmentItem[]>([])
  const [confirmedRemote, setConfirmedRemote] = useState<AppointmentItem[]>([])
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [modalityOverride, setModalityOverride] = useState<{
    query: string | null
    value: string
  } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const modalityFilter =
    modalityOverride && modalityOverride.query === modalityQuery
      ? modalityOverride.value
      : defaultModality

  const loadAppointments = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const qs = statusFilter !== 'ALL' ? `?status=${encodeURIComponent(statusFilter)}` : ''
      const res = await partnerApiFetch<{ appointments: AppointmentItem[] }>(
        `/api/parceiro/appointments${qs}`,
      )
      const list = res.appointments || []
      setAppointments(list)
      if (statusFilter === 'ALL' || statusFilter === 'CONFIRMED') {
        setConfirmedRemote(
          list.filter((appt) => appt.modality === 'REMOTE' && appt.status === 'CONFIRMED'),
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao carregar agenda.')
    } finally {
      setLoading(false)
    }
  }, [statusFilter])

  useEffect(() => {
    void Promise.resolve().then(() => {
      void loadAppointments()
    })
  }, [loadAppointments])

  const handleDecision = async (
    appointmentId: string,
    status: 'CONFIRMED' | 'RESCHEDULE_REQUESTED' | 'CANCELLED' | 'COMPLETED',
  ) => {
    setUpdatingId(appointmentId)
    setError(null)
    try {
      await partnerApiFetch(`/api/parceiro/appointments/${appointmentId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
      await loadAppointments()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao atualizar agendamento.')
    } finally {
      setUpdatingId(null)
    }
  }

  const visibleAppointments =
    modalityFilter === 'ALL'
      ? appointments
      : appointments.filter((appt) => appt.modality === modalityFilter)

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Agenda da Clínica</h1>
          <p className="text-sm text-slate-500">
            Confirme solicitações, conclua atendimentos ou inicie teleconsultas remotas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrar por modalidade"
            value={modalityFilter}
            onChange={(e) =>
              setModalityOverride({ query: modalityQuery, value: e.target.value })
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Todas as modalidades</option>
            <option value="REMOTE">Teleconsulta (Remoto)</option>
            <option value="IN_PERSON">Presencial</option>
          </select>
          <select
            aria-label="Filtrar por status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Todos os status</option>
            <option value="REQUESTED">Solicitados</option>
            <option value="CONFIRMED">Confirmados</option>
            <option value="RESCHEDULE_REQUESTED">Reagendamento</option>
            <option value="COMPLETED">Concluídos</option>
            <option value="CANCELLED">Cancelados</option>
          </select>
          <button
            onClick={() => void loadAppointments()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={14} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Painel de destaque: Teleconsultas por Vídeo */}
      <section className="rounded-2xl border border-teal-200 bg-teal-50/60 p-5 space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#00695C] text-white">
            <Video size={16} />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">Teleconsultas por Vídeo</h2>
          </div>
        </div>

        {confirmedRemote.length > 0 ? (
          <div className="space-y-2.5">
            {confirmedRemote.map((appt) => (
              <div
                key={`video-${appt.appointmentId}`}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-teal-200/80 bg-white px-4 py-3"
              >
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-slate-900">
                    {getSafePatientName(appt)}
                  </p>
                  <p className="text-xs text-slate-500">
                    Horário: {formatAppointmentTime(appt)}
                  </p>
                </div>
                <Link
                  href={`/parceiro/video/${appt.appointmentId}?patientId=${encodeURIComponent(appt.patientUserId)}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#00695C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#00554A] transition"
                >
                  <Video size={14} />
                  Entrar na Sala de Vídeo
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-teal-900/80">
            Nenhuma teleconsulta remota confirmada no momento. Confirme uma solicitação remota
            abaixo para liberar a sala de vídeo.
          </p>
        )}
      </section>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Carregando agendamentos...
        </div>
      ) : visibleAppointments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Nenhum agendamento encontrado neste filtro.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleAppointments.map((appt) => (
            <div
              key={appt.appointmentId}
              className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Calendar size={16} className="text-teal-700" />
                  <span className="font-bold text-slate-900">
                    {getSafePatientName(appt)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      appt.modality === 'REMOTE'
                        ? 'bg-teal-100 text-teal-800'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {getModalityLabel(appt.modality)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      STATUS_BADGE_CLASSES[appt.status] ?? 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {getStatusLabel(appt.status)}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Horário: {formatAppointmentTime(appt)}
                </p>
                {appt.patientNote?.trim() && (
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Paciente:</span>{' '}
                    {appt.patientNote.trim()}
                  </p>
                )}
                {appt.partnerNote?.trim() && (
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">Clínica:</span>{' '}
                    {appt.partnerNote.trim()}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {appt.status === 'REQUESTED' && (
                  <>
                    <button
                      disabled={updatingId === appt.appointmentId}
                      onClick={() => void handleDecision(appt.appointmentId, 'CONFIRMED')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check size={14} />
                      Confirmar
                    </button>
                    <button
                      disabled={updatingId === appt.appointmentId}
                      onClick={() => void handleDecision(appt.appointmentId, 'CANCELLED')}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
                    >
                      <X size={14} />
                      Recusar
                    </button>
                  </>
                )}

                {appt.status === 'CONFIRMED' && (
                  <>
                    {appt.modality === 'REMOTE' && (
                      <Link
                        href={`/parceiro/video/${appt.appointmentId}?patientId=${encodeURIComponent(appt.patientUserId)}`}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#00695C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00554A]"
                      >
                        <Video size={14} />
                        Entrar na Sala de Vídeo
                      </Link>
                    )}
                    <button
                      disabled={updatingId === appt.appointmentId}
                      onClick={() => void handleDecision(appt.appointmentId, 'COMPLETED')}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <CheckCheck size={14} />
                      Concluir
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function PartnerAgendaPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Carregando agenda...
        </div>
      }
    >
      <PartnerAgendaContent />
    </Suspense>
  )
}
