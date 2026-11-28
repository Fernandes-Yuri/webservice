'use client'

import { useCallback, useEffect, useState } from 'react'
import { Bell, Send, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'

interface ReminderItem {
  id: string
  title: string
  body: string
  targetScope?: string
  createdAt: string
  ackCount?: number
  totalRecipients?: number
}

export default function PartnerRemindersPage() {
  const [reminders, setReminders] = useState<ReminderItem[]>([])
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const loadReminders = useCallback(async () => {
    setLoading(true)
    try {
      const res = await partnerApiFetch<{ reminders: ReminderItem[] }>('/api/parceiro/reminders')
      setReminders(res.reminders || [])
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao carregar lembretes.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(() => {
      void loadReminders()
    })
  }, [loadReminders])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !body.trim()) return
    setSending(true)
    setFeedback(null)
    try {
      await partnerApiFetch('/api/parceiro/reminders', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          targetScope: 'ALL_ACTIVE',
        }),
      })
      setTitle('')
      setBody('')
      setFeedback({ type: 'ok', text: 'Lembrete enviado para os participantes ativos.' })
      await loadReminders()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao enviar lembrete.',
      })
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lembretes do Programa</h1>
          <p className="text-sm text-slate-500">
            Envie avisos de acompanhamento para os participantes vinculados ao programa da clínica.
          </p>
        </div>
        <button
          onClick={() => void loadReminders()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw size={14} />
          Atualizar
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          {feedback.text}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
      >
        <div className="flex items-center gap-2 font-bold text-slate-900">
          <Bell size={18} className="text-[var(--partner-primary)]" />
          <h2>Novo Lembrete</h2>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Título</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex.: Hidratação e registro diário"
            maxLength={120}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Mensagem</label>
          <textarea
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Escreva a orientação para os participantes..."
            maxLength={500}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={sending || !title.trim() || !body.trim()}
          className="inline-flex items-center gap-2 rounded-xl bg-[var(--partner-primary)] px-4 py-2 text-sm font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] disabled:opacity-50"
        >
          <Send size={15} />
          {sending ? 'Enviando...' : 'Enviar Lembrete'}
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3 text-xs font-bold uppercase tracking-wider text-slate-500">
          Histórico de Lembretes ({reminders.length})
        </div>
        {loading ? (
          <div className="p-6 text-sm text-slate-500">Carregando lembretes...</div>
        ) : reminders.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">Nenhum lembrete enviado ainda.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reminders.map((r) => (
              <div key={r.id} className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">{r.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{r.body}</p>
                </div>
                <div className="text-right text-xs text-slate-400 flex-shrink-0">
                  <p>{new Date(r.createdAt).toLocaleString('pt-BR')}</p>
                  {typeof r.ackCount === 'number' && (
                    <p className="text-emerald-700 font-semibold mt-0.5">
                      {r.ackCount} confirmado(s)
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
