'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { Users, Send, Bot, UserCheck, RefreshCw, AlertCircle, Video } from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'

interface ParticipantItem {
  patientUserId: string
  displayName?: string | null
  email?: string | null
  enrolledAt?: string | null
  sharedCategories?: string[]
}

interface DirectMessage {
  messageId: string
  senderRole: string
  body: string
  createdAt: string
}

interface ThreadSummary {
  mode?: string
}

export default function PartnerParticipantsPage() {
  const [participants, setParticipants] = useState<ParticipantItem[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null)
  const [messages, setMessages] = useState<DirectMessage[]>([])
  const [threadMode, setThreadMode] = useState<string>('HUMAN_ACTIVE')
  const [messageInput, setMessageInput] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [chatDisabled, setChatDisabled] = useState(false)
  const [directPartnerChatEnabled, setDirectPartnerChatEnabled] = useState(true)
  const [videoCallsEnabled, setVideoCallsEnabled] = useState(true)

  const loadParticipants = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await partnerApiFetch<{ participants: ParticipantItem[] }>(
        '/api/parceiro/participants',
      )
      const list = res.participants || []
      setParticipants(list)
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].patientUserId)
      }
      // Descobre se o chat direto do programa está habilitado (experienceConfig.features).
      try {
        const prog = await partnerApiFetch<{
          program?: { experienceConfig?: { features?: Record<string, unknown> } } | null
        }>('/api/parceiro/program')
        const enabled =
          prog?.program?.experienceConfig?.features?.directPartnerChatEnabled
        setDirectPartnerChatEnabled(
          enabled === undefined ? true : String(enabled) === 'true' || enabled === true,
        )
        const videoEnabled =
          prog?.program?.experienceConfig?.features?.videoCallsEnabled
        setVideoCallsEnabled(
          videoEnabled === undefined
            ? true
            : String(videoEnabled) === 'true' || videoEnabled === true,
        )
      } catch {
        // Não consigo ler o programa: assume habilitado e deixa a API de mensagens decidir.
        setDirectPartnerChatEnabled(true)
        setVideoCallsEnabled(true)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao listar participantes.')
    } finally {
      setLoading(false)
    }
  }, [selectedId])

  useEffect(() => {
    void Promise.resolve().then(() => {
      void loadParticipants()
    })
  }, [loadParticipants])

  const loadParticipantDetail = useCallback(async (patientId: string) => {
    try {
      const [sumRes, msgRes] = await Promise.all([
        partnerApiFetch<Record<string, unknown>>(
          `/api/parceiro/participants/${patientId}/summary`,
        ).catch(() => null),
        partnerApiFetch<{
          messages: DirectMessage[]
          thread?: ThreadSummary | null
        }>(`/api/parceiro/participants/${patientId}/messages`),
      ])
      setSummary(sumRes)
      setMessages(msgRes.messages || [])
      setThreadMode(msgRes.thread?.mode || 'HUMAN_ACTIVE')
      await partnerApiFetch(`/api/parceiro/participants/${patientId}/messages/read`, {
        method: 'POST',
      }).catch(() => null)
    } catch (err) {
      const msg = err instanceof Error ? err.message : ''
      const isDisabled =
        !directPartnerChatEnabled ||
        /409|desativ|desabil|não está disponível|indisponível|conflito/i.test(msg)
      if (isDisabled) {
        setChatDisabled(true)
        setError(null)
        setMessages([])
        setSummary(null)
      } else {
        setError(msg || 'Erro ao carregar conversa.')
        setChatDisabled(false)
      }
    }
  }, [])

  useEffect(() => {
    // setState fora do corpo síncrono do effect (evita cascata de renders)
    void Promise.resolve().then(() => {
      setChatDisabled(false)
      setError(null)
      if (selectedId) {
        void loadParticipantDetail(selectedId)
      }
    })
  }, [selectedId, loadParticipantDetail])

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedId || !messageInput.trim()) return
    setSending(true)
    try {
      await partnerApiFetch(`/api/parceiro/participants/${selectedId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ body: messageInput.trim() }),
      })
      setMessageInput('')
      await loadParticipantDetail(selectedId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao enviar mensagem.')
    } finally {
      setSending(false)
    }
  }

  const handleHandoff = async (mode: 'HUMAN_ACTIVE' | 'AI_ACTIVE') => {
    if (!selectedId) return
    try {
      await partnerApiFetch(`/api/parceiro/participants/${selectedId}/chat-handoff`, {
        method: 'POST',
        body: JSON.stringify({ mode }),
      })
      setThreadMode(mode)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao alternar atendimento.')
    }
  }

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Participantes & Chat Direto</h1>
          <p className="text-sm text-slate-500">
            Pacientes vinculados ao programa da clínica, resumo autorizado e handoff IA.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {videoCallsEnabled && (
            <Link
              href="/parceiro/agenda?modality=REMOTE"
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--partner-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] transition"
            >
              <Video size={14} />
              Agendar / Vídeo
            </Link>
          )}
          <button
            onClick={() => void loadParticipants()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lista de participantes */}
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-100 px-4 py-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
            <Users size={15} />
            Vinculados ({participants.length})
          </div>
          {loading ? (
            <div className="p-6 text-sm text-slate-500">Carregando participantes...</div>
          ) : participants.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">Nenhum participante vinculado.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {participants.map((p) => (
                <button
                  key={p.patientUserId}
                  onClick={() => setSelectedId(p.patientUserId)}
                  className={`w-full text-left px-4 py-3.5 transition ${
                    selectedId === p.patientUserId
                      ? 'bg-[var(--partner-primary-soft)] border-l-4 border-[var(--partner-primary)]'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {p.displayName || 'Participante'}
                  </p>
                  {p.enrolledAt ? (
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      Vinculado em{' '}
                      {new Date(p.enrolledAt).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                      })}
                    </p>
                  ) : p.sharedCategories?.length ? (
                    <p className="text-xs text-slate-500 truncate mt-0.5">
                      {p.sharedCategories.length} categoria(s) compartilhada(s)
                    </p>
                  ) : null}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Chat e Resumo */}
        <div className="lg:col-span-2 space-y-4">
          {selectedId ? (
            chatDisabled ? (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm">
                <div className="flex items-start gap-3">
                  <AlertCircle size={18} className="text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-900">
                      Chat direto desativado neste programa
                    </p>
                    <p className="text-slate-600 mt-1">
                      O recurso de chat direto não está disponível para este
                      programa. Configure-o no Estúdio White-Label.
                    </p>
                    <Link
                      href="/parceiro/estudio"
                      className="mt-3 inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50/80 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 transition"
                    >
                      Abrir Estúdio
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-slate-400 uppercase">
                    Modo da Conversa
                  </p>
                  <p className="text-sm font-bold text-slate-900">
                    {threadMode === 'AI_ACTIVE'
                      ? 'Recepção Virtual IA ativa'
                      : 'Atendimento Humano ativo'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => void handleHandoff('HUMAN_ACTIVE')}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      threadMode === 'HUMAN_ACTIVE'
                        ? 'bg-[var(--partner-primary)] text-[var(--partner-primary-fg)]'
                        : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <UserCheck size={14} />
                    Assumir Humano
                  </button>
                  <button
                    onClick={() => void handleHandoff('AI_ACTIVE')}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      threadMode === 'AI_ACTIVE'
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Bot size={14} />
                    Devolver para IA
                  </button>
                </div>
              </div>

              {summary && (
                <div className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    Resumo Autorizado
                  </p>
                  <pre className="text-xs text-slate-700 bg-slate-50 rounded-xl p-3 overflow-x-auto max-h-40">
                    {JSON.stringify(summary, null, 2)}
                  </pre>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 bg-white flex flex-col h-[420px]">
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {messages.length === 0 ? (
                    <p className="text-sm text-slate-400 text-center mt-12">
                      Nenhuma mensagem nesta conversa ainda.
                    </p>
                  ) : (
                    messages.map((m) => {
                      const isPartner = m.senderRole === 'PARTNER' || m.senderRole === 'AI_RECEPTIONIST'
                      return (
                        <div
                          key={m.messageId}
                          className={`flex flex-col max-w-[80%] ${
                            isPartner ? 'ml-auto items-end' : 'mr-auto items-start'
                          }`}
                        >
                          <span className="text-[10px] font-semibold text-slate-400 mb-0.5">
                            {m.senderRole}
                          </span>
                          <div
                            className={`rounded-2xl px-3.5 py-2 text-sm ${
                              isPartner
                                ? 'bg-[var(--partner-primary)] text-[var(--partner-primary-fg)]'
                                : 'bg-slate-100 text-slate-800'
                            }`}
                          >
                            {m.body}
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>

                <form
                  onSubmit={handleSendMessage}
                  className="border-t border-slate-100 p-3 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={messageInput}
                    onChange={(e) => setMessageInput(e.target.value)}
                    placeholder="Escreva uma resposta direta..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !messageInput.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--partner-primary)] px-4 py-2 text-sm font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] disabled:opacity-50"
                  >
                    <Send size={15} />
                    Enviar
                  </button>
                </form>
              </div>
            </>
          )
          )
          : (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
              Selecione um participante para visualizar o resumo e conversar.
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
