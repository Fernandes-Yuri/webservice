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
import {
  decryptRelayPayload,
  getExistingDeviceE2eeKey,
  getOrCreateSessionE2eeKey,
} from '@/lib/partner-e2ee'
import PartnerVaultPanel from '@/components/PartnerVaultPanel'
import TechnicalInfo from '@/components/TechnicalInfo'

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

const DOCUMENT_KIND_LABELS: Record<string, string> = {
  HEALTH_METRICS_PDF: 'Relatório de saúde',
  PRE_CONSULTATION_PDF: 'Preparação para consulta',
  EXAMS_ORGANIZER_PDF: 'Organização de exames',
}

function documentKindLabel(kind: string): string {
  return DOCUMENT_KIND_LABELS[kind] || 'Documento do paciente'
}

async function registerBrowserDocumentKey(): Promise<string> {
  const { publicKeySpkiBase64, fingerprintShort } = await getOrCreateSessionE2eeKey()
  await partnerApiFetch('/api/parceiro/e2ee-key', {
    method: 'PUT',
    body: JSON.stringify({ publicKey: publicKeySpkiBase64 }),
  })
  return fingerprintShort
}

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
      const nextDocuments = res.documents || []
      setDocuments(nextDocuments)
      const now = Date.now()
      const hasDocumentInQueue = nextDocuments.some(
        (doc) =>
          (doc.status || 'READY_FOR_PICKUP') === 'READY_FOR_PICKUP' &&
          new Date(doc.expiresAt).getTime() > now,
      )
      if (hasDocumentInQueue) {
        try {
          setFingerprint(await registerBrowserDocumentKey())
        } catch (keyError) {
          setFeedback({
            type: 'err',
            text:
              keyError instanceof Error
                ? keyError.message
                : 'Não foi possível preparar este navegador para receber documentos.',
          })
        }
      }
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
      void getExistingDeviceE2eeKey()
        .then((key) => setFingerprint(key?.fingerprintShort || null))
        .catch(() => undefined)
    })
  }, [loadDocuments])

  const handlePublishSessionKey = async () => {
    setRegisteringKey(true)
    setFeedback(null)
    try {
      setFingerprint(await registerBrowserDocumentKey())
      setFeedback({
        type: 'ok',
        text: 'Este navegador está pronto para receber e abrir novos documentos com segurança.',
      })
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Não foi possível preparar este navegador.',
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
    const { keyPair, fingerprintShort } = await getOrCreateSessionE2eeKey()
    if (doc.ownerKeyFingerprint && !doc.ownerKeyFingerprint.startsWith(fingerprintShort)) {
      throw new Error('Este documento foi enviado para uma chave antiga que já não está neste navegador. Solicite uma nova cópia para conseguir abri-lo.')
    }
    const bundle = await partnerApiFetch<DownloadBundle>(
      `/api/parceiro/documents/${doc.docId}/download-url`,
    )
    if (!bundle?.senderPublicKey || !bundle?.wrappedDekJson) {
      throw new Error('Este documento está incompleto e não pode ser aberto. Solicite uma nova cópia.')
    }

    const cipherResp = await fetch(`/api/parceiro/documents/${doc.docId}/ciphertext`, {
      credentials: 'same-origin',
      cache: 'no-store',
    })
    if (!cipherResp.ok) {
      throw new Error(
        await readErrorDetail(
          cipherResp,
          'Não foi possível obter o documento. Tente novamente em alguns instantes.',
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
            text: 'Documento aberto com segurança. Nenhuma cópia foi removida.',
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
            text: 'Download concluído com segurança.',
          })
        } catch (ackErr) {
          setDocErrors((prev) => ({
            ...prev,
            [doc.docId]:
              ackErr instanceof Error
                ? ackErr.message
                : 'O arquivo foi baixado, mas não foi possível confirmar o recebimento.',
          }))
          setFeedback({
            type: 'ok',
            text: 'Download concluído. A confirmação ficou pendente; tente atualizar em instantes.',
          })
        }
        await loadDocuments()
      } catch (err) {
        setDocErrors((prev) => ({
          ...prev,
          [doc.docId]:
            err instanceof Error ? err.message : 'Não foi possível abrir o documento.',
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
          <div className="flex items-center gap-1">
            <h1 className="text-2xl font-bold text-slate-900">Documentos seguros</h1>
            <TechnicalInfo>
              Os documentos usam criptografia de ponta a ponta (E2EE), com ECDH P-256 e
              AES-GCM. A abertura acontece no navegador e a chave privada não é enviada ao servidor.
            </TechnicalInfo>
          </div>
          <p className="text-sm text-slate-500">Somente este navegador pode abrir os documentos enviados para ele.</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handlePublishSessionKey()}
            disabled={registeringKey}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--partner-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] disabled:opacity-50"
          >
            <KeyRound size={14} />
            {registeringKey ? 'Preparando...' : 'Proteger este navegador'}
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
          Este navegador está protegido e pronto para novos documentos.
          <TechnicalInfo title="Identificação de segurança">
            Código desta chave: <code className="font-mono font-bold">{fingerprint}</code>. Ele
            permite confirmar se um documento foi enviado para este navegador.
          </TechnicalInfo>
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
          Documentos recebidos ({documents.length})
        </div>

        {loading ? (
          <div className="p-6 text-sm text-slate-500">Carregando documentos...</div>
        ) : documents.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Nenhum documento pendente de leitura no momento.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {documents.map((doc) => {
              const effectiveStatus = doc.status || 'READY_FOR_PICKUP'
              const isReady = effectiveStatus === 'READY_FOR_PICKUP'
              const keyMismatch = !!fingerprint && !!doc.ownerKeyFingerprint && !doc.ownerKeyFingerprint.startsWith(fingerprint)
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
                      <span className="font-bold text-sm text-slate-900">
                        {documentKindLabel(doc.docKind)}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                        {keyMismatch ? 'Precisa de nova cópia' : isReady ? 'Pronto para leitura' : effectiveStatus}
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
                          disabled={isBusy || keyMismatch}
                          aria-busy={activeAction === 'view'}
                          onClick={() => void runDocAction(doc, 'view')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--partner-primary-border)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--partner-primary)] hover:bg-[var(--partner-primary-soft)] disabled:opacity-50"
                        >
                          <Eye size={14} />
                          {activeAction === 'view' ? 'Abrindo...' : 'Visualizar'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy || keyMismatch}
                          aria-busy={activeAction === 'download'}
                          onClick={() => void runDocAction(doc, 'download')}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--partner-primary)] px-3.5 py-2 text-xs font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] disabled:opacity-50"
                        >
                          <Download size={14} />
                          {activeAction === 'download' ? 'Baixando...' : 'Baixar'}
                        </button>
                      </div>
                      {keyMismatch && (
                        <p role="alert" className="max-w-sm text-xs font-medium text-amber-700">
                          Este arquivo foi enviado para uma proteção antiga. Solicite uma nova cópia para visualizar ou baixar.
                        </p>
                      )}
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
