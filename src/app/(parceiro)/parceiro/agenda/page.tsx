'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Calendar, Check, X, CheckCheck, Video, RefreshCw, AlertCircle, Plus } from 'lucide-react'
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

interface ParticipantOption {
  patientUserId: string
  displayName?: string | null
}

const MODALITY_LABELS: Record<string, string> = {
  IN_PERSON: 'Presencial',
  REMOTE: 'Teleconsulta (Remoto)',
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Solicitado',
  REQUESTED: 'Solicitado',
  CONFIRMED: 'Confirmado',
  RESCHEDULE_REQUESTED: 'Reagendamento',
  COMPLETED: 'Concluído',
  CANCELLED: 'Cancelado',
}

const STATUS_BADGE_CLASSES: Record<string, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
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

function getSafeParticipantLabel(p: ParticipantOption, index: number): string {
  const name = p.displayName?.trim()
  return name && name.length > 0 ? name : `Participante #${index + 1}`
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
  const router = useRouter()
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

  // Modal de criação pela clínica
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [participants, setParticipants] = useState<ParticipantOption[]>([])
  const [loadingParticipants, setLoadingParticipants] = useState(false)
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [newModality, setNewModality] = useState<'REMOTE' | 'IN_PERSON'>('REMOTE')
  const [immediateSlot, setImmediateSlot] = useState(true)
  const [scheduledDateTime, setScheduledDateTime] = useState('')
  const [partnerNote, setPartnerNote] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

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

  const openCreateModal = async () => {
    setShowCreateModal(true)
    setCreateError(null)
    setNewModality(modalityFilter === 'IN_PERSON' ? 'IN_PERSON' : 'REMOTE')
    setImmediateSlot(true)
    setScheduledDateTime('')
    setPartnerNote('')
    setLoadingParticipants(true)
    try {
      const res = await partnerApiFetch<{ participants: ParticipantOption[] }>(
        '/api/parceiro/participants',
      )
      const list = res.participants || []
      setParticipants(list)
      if (list.length > 0) {
        setSelectedPatientId((prev) => prev || list[0].patientUserId)
      }
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Não foi possível carregar participantes.',
      )
    } finally {
      setLoadingParticipants(false)
    }
  }

  const handleCreateAppointment = async (startVideoNow: boolean) => {
    if (!selectedPatientId) {
      setCreateError('Selecione um participante vinculado.')
      return
    }
    let scheduledAtIso: string | undefined
    let requestedSlotText = 'Atendimento imediato'

    if (!immediateSlot) {
      if (!scheduledDateTime) {
        setCreateError('Informe a data e o horário ou marque Atendimento imediato.')
        return
      }
      const parsed = new Date(scheduledDateTime)
      if (Number.isNaN(parsed.getTime())) {
        setCreateError('Data e horário inválidos.')
        return
      }
      scheduledAtIso = parsed.toISOString()
      requestedSlotText = parsed.toLocaleString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    }

    setCreating(true)
    setCreateError(null)
    try {
      const modalityToSend = startVideoNow ? 'REMOTE' : newModality
      const res = await partnerApiFetch<{ appointment: AppointmentItem }>(
        '/api/parceiro/appointments',
        {
          method: 'POST',
          body: JSON.stringify({
            patientUserId: selectedPatientId,
            modality: modalityToSend,
            requestedSlotText,
            scheduledAt: scheduledAtIso,
            partnerNote: partnerNote.trim() || undefined,
            confirmImmediately: true,
          }),
        },
      )
      const created = res.appointment
      setShowCreateModal(false)
      if (startVideoNow && created?.appointmentId) {
        router.push(
          `/parceiro/video/${created.appointmentId}?patientId=${encodeURIComponent(created.patientUserId)}`,
        )
        return
      }
      await loadAppointments()
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Erro ao criar agendamento.',
      )
    } finally {
      setCreating(false)
    }
  }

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
          <button
            type="button"
            onClick={() => void openCreateModal()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--partner-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] transition"
          >
            <Plus size={14} />
            Novo Agendamento / Teleconsulta
          </button>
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
            <option value="PENDING">Solicitados</option>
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
      <section className="rounded-2xl border border-[var(--partner-primary-border)] bg-[var(--partner-primary-soft)] p-5 space-y-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--partner-primary)] text-[var(--partner-primary-fg)]">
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
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-[var(--partner-primary-border)] bg-white px-4 py-3"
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
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--partner-primary)] px-4 py-2 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] transition"
                >
                  <Video size={14} />
                  Entrar na Sala de Vídeo
                </Link>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-[var(--partner-primary)]">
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
                  <Calendar size={16} className="text-[var(--partner-primary)]" />
                  <span className="font-bold text-slate-900">
                    {getSafePatientName(appt)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      appt.modality === 'REMOTE'
                        ? 'bg-[var(--partner-primary-soft)] text-[var(--partner-primary)]'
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
                {(appt.status === 'PENDING' || appt.status === 'REQUESTED') && (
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
                        className="inline-flex items-center gap-1 rounded-xl bg-[var(--partner-primary)] px-3 py-1.5 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)]"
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

      {/* Modal: Novo Agendamento / Teleconsulta */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-appointment-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id="create-appointment-title" className="text-lg font-bold text-slate-900">
                Novo Agendamento / Teleconsulta
              </h2>
              <button
                type="button"
                aria-label="Fechar modal"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            {createError && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
                <AlertCircle size={15} />
                {createError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Participante
                </label>
                {loadingParticipants ? (
                  <p className="text-xs text-slate-500">Carregando participantes...</p>
                ) : participants.length === 0 ? (
                  <p className="text-xs text-amber-700">
                    Nenhum participante vinculado ao programa.
                  </p>
                ) : (
                  <select
                    value={selectedPatientId}
                    onChange={(e) => setSelectedPatientId(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[var(--partner-primary)] focus:outline-none"
                  >
                    {participants.map((p, idx) => (
                      <option key={p.patientUserId} value={p.patientUserId}>
                        {getSafeParticipantLabel(p, idx)}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Modalidade
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setNewModality('REMOTE')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      newModality === 'REMOTE'
                        ? 'border-[var(--partner-primary)] bg-[var(--partner-primary-soft)] text-[var(--partner-primary)]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Teleconsulta (Remoto)
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewModality('IN_PERSON')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                      newModality === 'IN_PERSON'
                        ? 'border-[var(--partner-primary)] bg-[var(--partner-primary-soft)] text-[var(--partner-primary)]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    Presencial
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Data e Horário
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={immediateSlot}
                    onChange={(e) => setImmediateSlot(e.target.checked)}
                    className="rounded border-slate-300 accent-[var(--partner-primary)] focus:ring-[var(--partner-primary-ring)]"
                  />
                  Atendimento imediato / Agora
                </label>
                {!immediateSlot && (
                  <input
                    type="datetime-local"
                    value={scheduledDateTime}
                    onChange={(e) => setScheduledDateTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[var(--partner-primary)] focus:outline-none"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observação (opcional)
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={partnerNote}
                  onChange={(e) => setPartnerNote(e.target.value)}
                  placeholder="Ex.: Retorno de acompanhamento ou orientações iniciais..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-[var(--partner-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                disabled={creating}
                onClick={() => setShowCreateModal(false)}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancelar
              </button>
              {newModality === 'REMOTE' ? (
                <>
                  <button
                    type="button"
                    disabled={creating || participants.length === 0}
                    onClick={() => void handleCreateAppointment(false)}
                    className="rounded-xl border border-[var(--partner-primary-border)] bg-[var(--partner-primary-soft)] px-3.5 py-2 text-xs font-semibold text-[var(--partner-primary)] hover:opacity-90 disabled:opacity-50"
                  >
                    Agendar Teleconsulta
                  </button>
                  <button
                    type="button"
                    disabled={creating || participants.length === 0}
                    onClick={() => void handleCreateAppointment(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--partner-primary)] px-4 py-2 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] disabled:opacity-50"
                  >
                    <Video size={14} />
                    Criar e Iniciar Vídeo Agora
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={creating || participants.length === 0}
                  onClick={() => void handleCreateAppointment(false)}
                  className="rounded-xl bg-[var(--partner-primary)] px-4 py-2 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] disabled:opacity-50"
                >
                  Agendar Presencial
                </button>
              )}
            </div>
          </div>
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
