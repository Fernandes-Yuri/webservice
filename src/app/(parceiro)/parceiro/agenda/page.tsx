'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Calendar, Check, X, CheckCheck, Video, RefreshCw, AlertCircle } from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'

interface AppointmentItem {
  id: string
  patientUserId: string
  patientDisplayName?: string | null
  modality: string
  status: string
  requestedSlotLabel?: string | null
  confirmedStartAt?: string | null
  notes?: string | null
}

export default function PartnerAgendaPage() {
  const [appointments, setAppointments] = useState<AppointmentItem[]>([])
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [updatingId, setUpdatingId] = useState<string | null>(null)

  const loadAppointments = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const qs = statusFilter !== 'ALL' ? `?status=${encodeURIComponent(statusFilter)}` : ''
      const res = await partnerApiFetch<{ appointments: AppointmentItem[] }>(
        `/api/parceiro/appointments${qs}`,
      )
      setAppointments(res.appointments || [])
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
    id: string,
    status: 'CONFIRMED' | 'RESCHEDULE_REQUESTED' | 'CANCELLED' | 'COMPLETED',
  ) => {
    setUpdatingId(id)
    setError(null)
    try {
      await partnerApiFetch(`/api/parceiro/appointments/${id}`, {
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

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Agenda da Clínica</h1>
          <p className="text-sm text-slate-500">
            Confirme solicitações, conclua atendimentos ou inicie teleconsultas remotas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="ALL">Todos os status</option>
            <option value="REQUESTED">Solicitados</option>
            <option value="CONFIRMED">Confirmados</option>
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
      ) : appointments.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Nenhum agendamento encontrado neste filtro.
        </div>
      ) : (
        <div className="space-y-3">
          {appointments.map((appt) => (
            <div
              key={appt.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-teal-700" />
                  <span className="font-bold text-slate-900">
                    {appt.patientDisplayName || appt.patientUserId}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {appt.modality}
                  </span>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                    {appt.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Horário: {appt.confirmedStartAt || appt.requestedSlotLabel || 'A combinar'}
                </p>
                {appt.notes && (
                  <p className="text-xs text-slate-600">{appt.notes}</p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {appt.status === 'REQUESTED' && (
                  <>
                    <button
                      disabled={updatingId === appt.id}
                      onClick={() => void handleDecision(appt.id, 'CONFIRMED')}
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                    >
                      <Check size={14} />
                      Confirmar
                    </button>
                    <button
                      disabled={updatingId === appt.id}
                      onClick={() => void handleDecision(appt.id, 'CANCELLED')}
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
                        href={`/parceiro/video/${appt.id}?patientId=${encodeURIComponent(appt.patientUserId)}`}
                        className="inline-flex items-center gap-1 rounded-xl bg-[#00695C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#00554A]"
                      >
                        <Video size={14} />
                        Iniciar Videochamada
                      </Link>
                    )}
                    <button
                      disabled={updatingId === appt.id}
                      onClick={() => void handleDecision(appt.id, 'COMPLETED')}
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
