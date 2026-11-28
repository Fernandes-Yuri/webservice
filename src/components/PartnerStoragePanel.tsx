'use client'

/**
 * Painel de armazenamento BYOS (Google Drive) do portal do parceiro.
 *
 * Auto-suficiente (sem props): consulta o status no BFF, conduz o OAuth e
 * permite desconectar. As cores vêm sempre das variáveis CSS de marca
 * (`--partner-primary*`), nunca de verde/teal fixo.
 *
 * Nenhum token OAuth transita por este componente: o navegador só é
 * redirecionado ao Google e volta para o callback server-side.
 */

import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  ExternalLink,
  FolderOpen,
  HardDrive,
  Link2,
  Loader2,
  RefreshCw,
  Unlink,
} from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'

interface StorageStatus {
  provider: 'GOOGLE_DRIVE'
  status: string
  accountEmail: string | null
  rootFolderId: string | null
  rootFolderName: string | null
  connectedAt: string | null
  lastError: string | null
}

interface StorageResponse {
  configured: boolean
  storage: StorageStatus | null
}

type Feedback = { type: 'ok' | 'err'; text: string } | null

const PRIMARY_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--partner-primary)] px-4 py-2 text-sm font-semibold text-[var(--partner-primary-fg)] transition hover:bg-[var(--partner-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--partner-primary-ring)] disabled:cursor-not-allowed disabled:opacity-50'

const SECONDARY_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--partner-primary-border)] bg-[var(--partner-primary-soft)] px-4 py-2 text-sm font-semibold text-[var(--partner-primary)] transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--partner-primary-ring)] disabled:cursor-not-allowed disabled:opacity-50'

/** Tradução dos códigos curtos devolvidos pelo callback (sem segredos). */
const REASON_LABELS: Record<string, string> = {
  state_invalido: 'A sessão de conexão expirou ou foi invalidada. Tente conectar novamente.',
  acesso_negado: 'A conta Google recusou a permissão de acesso ao Drive.',
  codigo_invalido: 'O Google devolveu um código de autorização inválido. Tente novamente.',
  sem_refresh_token:
    'O Google não concedeu acesso offline. Remova o acesso do app na conta Google e conecte novamente.',
  pasta_raiz: 'Não foi possível criar/localizar a pasta raiz no Google Drive.',
  salvar_config: 'O Drive autorizou, mas não foi possível salvar a conexão. Tente novamente.',
  nao_configurado: 'A integração com o Google Drive não está configurada neste ambiente.',
  troca_falhou: 'Não foi possível concluir a troca de tokens com o Google. Tente novamente.',
  sessao_expirada: 'Sua sessão do portal expirou. Entre novamente e refaça a conexão.',
  aguarde: 'Muitas tentativas em pouco tempo. Aguarde um minuto e tente de novo.',
  indisponivel: 'O serviço está indisponível no momento. Tente novamente em instantes.',
}

function formatDate(value: string | null): string | null {
  if (!value) return null
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toLocaleString('pt-BR')
}

export default function PartnerStoragePanel() {
  const [data, setData] = useState<StorageResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const response = await partnerApiFetch<StorageResponse>('/api/parceiro/storage')
      setData(response)
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível consultar o armazenamento.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(() => {
      void load()
    })
  }, [load])

  // Lê o retorno do OAuth (`?storage=connected|error&reason=...`) uma única vez
  // e limpa a query para o feedback não reaparecer no refresh.
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const storage = params.get('storage')
    if (!storage) return

    const reason = params.get('reason') || ''
    // Fora do corpo síncrono do efeito: evita render em cascata (regra do React).
    void Promise.resolve().then(() => {
      if (storage === 'connected') {
        setFeedback({ type: 'ok', text: 'Google Drive conectado com sucesso.' })
      } else if (storage === 'error') {
        setFeedback({
          type: 'err',
          text:
            REASON_LABELS[reason] ||
            'Não foi possível conectar o Google Drive. Tente novamente.',
        })
      }
    })

    params.delete('storage')
    params.delete('reason')
    const query = params.toString()
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`,
    )
  }, [])

  const handleDisconnect = async () => {
    if (!window.confirm('Desconectar o Google Drive? Os documentos continuarão na conta Google, mas o portal deixará de acessá-los.')) {
      return
    }
    setBusy(true)
    setFeedback(null)
    try {
      await partnerApiFetch('/api/parceiro/storage', { method: 'DELETE' })
      setFeedback({ type: 'ok', text: 'Google Drive desconectado.' })
      await load()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível desconectar o Google Drive.',
      })
    } finally {
      setBusy(false)
    }
  }

  const storage = data?.storage ?? null
  const connected =
    !!storage && (storage.status === 'CONNECTED' || storage.status === 'ACTIVE')
  const connectedAt = formatDate(storage?.connectedAt ?? null)

  return (
    <section aria-labelledby="partner-storage-title" className="max-w-3xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--partner-primary-border)] bg-[var(--partner-primary-soft)] text-[var(--partner-primary)]"
          >
            <HardDrive size={20} />
          </span>
          <div>
            <h2 id="partner-storage-title" className="text-lg font-bold text-slate-900">
              Armazenamento no Google Drive
            </h2>
            <p className="text-sm text-slate-500">
              A clínica guarda os documentos cifrados na própria conta Google. O portal nunca
              recebe a chave de descriptografia.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className={SECONDARY_BUTTON}
          aria-label="Atualizar status do armazenamento"
        >
          <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
          Atualizar
        </button>
      </header>

      <div aria-live="polite" className="space-y-3">
        {feedback && (
          <div
            role={feedback.type === 'err' ? 'alert' : 'status'}
            className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-800'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
            ) : (
              <AlertCircle size={16} className="mt-0.5 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 size={16} className="animate-spin" />
            Consultando o armazenamento…
          </p>
        </div>
      ) : data && !data.configured ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <p className="flex items-center gap-2 font-semibold">
            <AlertCircle size={16} />
            Google Drive não configurado neste ambiente
          </p>
          <p className="mt-2">
            A integração é habilitada por variáveis de ambiente do servidor:
          </p>
          <ul className="mt-2 list-disc space-y-1 pl-5 font-mono text-xs">
            <li>
              <code>GOOGLE_OAUTH_CLIENT_ID</code>
            </li>
            <li>
              <code>GOOGLE_OAUTH_CLIENT_SECRET</code>
            </li>
            <li>
              <code>GOOGLE_OAUTH_REDIRECT_URI</code> (opcional)
            </li>
          </ul>
          <p className="mt-2 text-xs">
            No Google Cloud Console, crie um cliente OAuth do tipo <em>Aplicativo da Web</em> e
            cadastre a URI de redirecionamento autorizada:{' '}
            <code>https://SEU-DOMINIO/api/parceiro/storage/callback</code>.
          </p>
        </div>
      ) : connected && storage ? (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <CheckCircle2 size={14} />
              Conectado
            </span>
            <span className="text-xs text-slate-500">Provider: {storage.provider}</span>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Conta Google
              </dt>
              <dd className="text-sm text-slate-800">
                {storage.accountEmail || 'Conta autorizada (e-mail não exposto pelo escopo drive.file)'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Pasta raiz
              </dt>
              <dd className="flex items-center gap-1.5 text-sm text-slate-800">
                <FolderOpen size={15} className="text-slate-400" />
                {storage.rootFolderName || 'BragaSaude-Documentos'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Conectado em
              </dt>
              <dd className="text-sm text-slate-800">{connectedAt || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                ID da pasta raiz
              </dt>
              <dd className="break-all font-mono text-xs text-slate-600">
                {storage.rootFolderId || '—'}
              </dd>
            </div>
          </dl>

          {storage.lastError && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Último erro registrado: {storage.lastError}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleDisconnect()}
              disabled={busy}
              className={SECONDARY_BUTTON}
            >
              <Unlink size={15} />
              {busy ? 'Desconectando…' : 'Desconectar'}
            </button>
            <a
              href="https://drive.google.com/"
              target="_blank"
              rel="noopener noreferrer"
              className={SECONDARY_BUTTON}
            >
              <ExternalLink size={15} />
              Abrir Google Drive
            </a>
          </div>
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center gap-2 text-sm text-slate-700">
            <Cloud size={16} className="text-slate-400" />
            <span>
              Google Drive <strong>não conectado</strong>.
            </span>
          </div>
          <p className="text-sm text-slate-500">
            Ao conectar, o portal pede somente permissão para criar e ler os arquivos que ele
            mesmo criar no seu Drive (escopo <code>drive.file</code>). O conteúdo é cifrado no
            navegador antes de sair do computador.
          </p>
          <div className="flex flex-wrap gap-2">
            <a href="/api/parceiro/storage/connect" className={PRIMARY_BUTTON}>
              <Link2 size={15} />
              Conectar Google Drive
            </a>
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className={SECONDARY_BUTTON}
            >
              <RefreshCw size={15} />
              Já conectei, verificar
            </button>
          </div>
        </div>
      )}

      <p className="text-xs text-slate-500">
        O portal nunca envia a chave do cofre ao servidor. Desconectar apenas revoga o acesso do
        portal; os arquivos permanecem na conta Google da clínica.
      </p>
    </section>
  )
}
