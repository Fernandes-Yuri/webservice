'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  FileLock2,
  KeyRound,
  Download,
  Eye,
  Check,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'
import { decryptRelayPayload, getOrCreateSessionE2eeKey } from '@/lib/partner-e2ee'
import PartnerVaultPanel from '@/components/PartnerVaultPanel'

interface DocumentItem {
  docId: string
  patientUserId: string
  patientName?: string | null
  docKind: string
  status?: string
  ciphertextSizeBytes: number
  ownerKeyFingerprint?: string | null
  committedAt?: string | null
  expiresAt: string
}

/**
 * Metadados E2EE do relay. O ciphertext NÃO é baixado da URL pré-assinada do
 * R2 no navegador (CORS + Zero-Knowledge); ele vem do BFF same-origin em
 * `/api/parceiro/documents/:docId/ciphertext`.
 */
interface DownloadBundle {
  senderPublicKey?: string | null
  wrappedDekJson?: string | null
}

type DocAction = 'view' | 'download'

/** Tempo de vida do object URL antes de revogar (leitura assíncrona do blob). */
const OBJECT_URL_TTL_MS = 120000

async function readErrorDetail(res: Response, fallback: string): Promise<string> {
  const data: unknown = await res.json().catch(() => null)
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail?: unknown }).detail
    if (typeof detail === 'string' && detail) return detail
  }
  return fallback
}

export default function PartnerDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [fingerprint, setFingerprint] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [registeringKey, setRegisteringKey] = useState(false)
  const [busy, setBusy] = useState<{ docId: string; action: DocAction } | null>(null)
  const [docErrors, setDocErrors] = useState<Record<string, string>>({})
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  const loadDocuments = useCallback(async () => {
    setLoading(true)
    try {
      const res = await partnerApiFetch<{ documents: DocumentItem[] }>('/api/parceiro/documents')
      setDocuments(res.documents || [])
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao listar documentos.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void Promise.resolve().then(() => {
      void loadDocuments()
    })
  }, [loadDocuments])

  const handlePublishSessionKey = async () => {
    setRegisteringKey(true)
    setFeedback(null)
    try {
      const { publicKeySpkiBase64, fingerprintShort } = await getOrCreateSessionE2eeKey()
      await partnerApiFetch('/api/parceiro/e2ee-key', {
        method: 'PUT',
        body: JSON.stringify({ publicKey: publicKeySpkiBase64 }),
      })
      setFingerprint(fingerprintShort)
      setFeedback({
        type: 'ok',
        text: `Chave efêmera de sessão publicada (${fingerprintShort}). Chave privada permanece apenas no navegador.`,
      })
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao registrar chave E2EE.',
      })
    } finally {
      setRegisteringKey(false)
    }
  }

  /**
   * Descriptografa localmente: metadados do gateway + ciphertext do BFF
   * same-origin. A URL pré-assinada do R2 nunca chega ao navegador.
   */
  const decryptDocument = useCallback(async (doc: DocumentItem): Promise<ArrayBuffer> => {
    const { keyPair } = await getOrCreateSessionE2eeKey()
    const bundle = await partnerApiFetch<DownloadBundle>(
      `/api/parceiro/documents/${doc.docId}/download-url`,
    )
    if (!bundle?.senderPublicKey || !bundle?.wrappedDekJson) {
      throw new Error('Metadados E2EE incompletos para descriptografia local.')
    }

    const cipherResp = await fetch(`/api/parceiro/documents/${doc.docId}/ciphertext`, {
      credentials: 'same-origin',
      cache: 'no-store',
    })
    if (!cipherResp.ok) {
      throw new Error(
        await readErrorDetail(
          cipherResp,
          'Falha ao obter o arquivo criptografado do Blind Relay.',
        ),
      )
    }
    const cipherBytes = await cipherResp.arrayBuffer()

    return decryptRelayPayload({
      privateKey: keyPair.privateKey,
      senderPublicKeyB64: bundle.senderPublicKey,
      wrappedDekJson: bundle.wrappedDekJson,
      ciphertextBytes: cipherBytes,
    })
  }, [])

  const runDocAction = useCallback(
    async (doc: DocumentItem, action: DocAction) => {
      setBusy({ docId: doc.docId, action })
      setFeedback(null)
      setDocErrors((prev) => {
        if (!(doc.docId in prev)) return prev
        const next = { ...prev }
        delete next[doc.docId]
        return next
      })

      try {
        // Visualizar: abre a aba ainda dentro do gesto do usuário (bloqueadores
        // exigem ativação) e só depois navega para o blob descriptografado.
        // `window.open(url, '_blank', 'noopener')` retorna null mesmo em
        // sucesso, por isso a aba é aberta em branco e reutilizada.
        const previewTab = action === 'view' ? window.open('about:blank', '_blank') : null
        if (action === 'view') {
          if (!previewTab) {
            throw new Error(
              'O navegador bloqueou a nova aba. Permita pop-ups para visualizar o documento.',
            )
          }
          previewTab.opener = null
        }

        let plainBytes: ArrayBuffer
        try {
          plainBytes = await decryptDocument(doc)
        } catch (err) {
          previewTab?.close()
          throw err
        }

        const blob = new Blob([plainBytes], { type: 'application/pdf' })
        const objectUrl = URL.createObjectURL(blob)

        if (previewTab) {
          // Revogação tardia: a aba lê o blob de forma assíncrona.
          setTimeout(() => URL.revokeObjectURL(objectUrl), OBJECT_URL_TTL_MS)
          previewTab.location.href = objectUrl
          setFeedback({
            type: 'ok',
            text: 'Documento descriptografado e aberto apenas nesta sessão. Nenhum ACK foi enviado.',
          })
          return
        }

        const anchor = document.createElement('a')
        anchor.href = objectUrl
        anchor.download = `documento-${doc.docId.slice(0, 8)}.pdf`
        anchor.rel = 'noopener'
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        // Revogação tardia: o navegador ainda grava o blob em disco.
        setTimeout(() => URL.revokeObjectURL(objectUrl), OBJECT_URL_TTL_MS)

        // ACK somente no download explícito (o ACK purga o relay no R2).
        try {
          await partnerApiFetch(`/api/parceiro/documents/${doc.docId}/ack`, {
            method: 'POST',
            body: JSON.stringify({ status: 'DOWNLOADED' }),
          })
          setFeedback({
            type: 'ok',
            text: 'Documento descriptografado localmente e baixado. Relay purgado do Blind Relay.',
          })
        } catch (ackErr) {
          setDocErrors((prev) => ({
            ...prev,
            [doc.docId]:
              ackErr instanceof Error
                ? ackErr.message
                : 'Arquivo baixado, mas o ACK do relay falhou.',
          }))
          setFeedback({
            type: 'ok',
            text: 'Download concluído. O ACK do relay falhou; tente novamente em instantes.',
          })
        }
        await loadDocuments()
      } catch (err) {
        setDocErrors((prev) => ({
          ...prev,
          [doc.docId]:
            err instanceof Error ? err.message : 'Erro ao descriptografar documento.',
        }))
      } finally {
        setBusy(null)
      }
    },
    [decryptDocument, loadDocuments],
  )

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Documentos E2EE (Zero-Knowledge)</h1>
          <p className="text-sm text-slate-500">
            Descriptografia 100% no navegador via WebCrypto (ECDH P-256 + AES-GCM). O ciphertext é
            entregue pelo BFF same-origin; a URL pré-assinada nunca chega ao navegador.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handlePublishSessionKey()}
            disabled={registeringKey}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--partner-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] disabled:opacity-50"
          >
            <KeyRound size={14} />
            {registeringKey ? 'Publicando...' : 'Ativar Chave E2EE da Sessão'}
          </button>
          <button
            type="button"
            onClick={() => void loadDocuments()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={14} />
            Atualizar
          </button>
        </div>
      </div>

      {fingerprint && (
        <div className="rounded-xl border border-[var(--partner-primary-border)] bg-[var(--partner-primary-soft)] px-4 py-2.5 text-xs text-[var(--partner-primary)]">
          Chave efêmera ativa nesta sessão: <code className="font-mono font-bold">{fingerprint}</code>
        </div>
      )}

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

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
          <FileLock2 size={15} />
          Fila Blind Relay ({documents.length})
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-500">Carregando documentos E2EE...</div>
        ) : documents.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Nenhum documento E2EE pendente de leitura no momento.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {documents.map((doc) => {
              const effectiveStatus = doc.status || 'READY_FOR_PICKUP'
              const isReady = effectiveStatus === 'READY_FOR_PICKUP'
              const activeAction = busy?.docId === doc.docId ? busy.action : null
              const isBusy = activeAction !== null
              const docError = docErrors[doc.docId]
              return (
                <div
                  key={doc.docId}
                  className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-900">{doc.docKind}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {isReady ? 'Pronto para leitura' : effectiveStatus}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Paciente: {doc.patientName?.trim() || doc.patientUserId} · {(doc.ciphertextSizeBytes / 1024).toFixed(1)} KB
                    </p>
                  </div>

                  {isReady ? (
                    <div className="flex flex-col items-start gap-2 sm:items-end">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-busy={activeAction === 'view'}
                          onClick={() => void runDocAction(doc, 'view')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--partner-primary-border)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--partner-primary)] hover:bg-[var(--partner-primary-soft)] disabled:opacity-50"
                        >
                          <Eye size={14} />
                          {activeAction === 'view' ? 'Abrindo...' : 'Visualizar'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          aria-busy={activeAction === 'download'}
                          onClick={() => void runDocAction(doc, 'download')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--partner-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] disabled:opacity-50"
                        >
                          <Download size={14} />
                          {activeAction === 'download' ? 'Baixando...' : 'Baixar'}
                        </button>
                      </div>
                      {docError && (
                        <p role="alert" className="text-xs font-medium text-red-700">
                          {docError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                      <Check size={14} />
                      Recebido
                    </span>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Cofre Zero-Knowledge no armazenamento próprio da clínica (BYOS). */}
      <PartnerVaultPanel />
    </div>
  )
}
