'use client'

import { useCallback, useEffect, useState } from 'react'
import { FileLock2, KeyRound, Download, Check, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'
import { decryptRelayPayload, getOrCreateSessionE2eeKey } from '@/lib/partner-e2ee'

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

interface DownloadBundle {
  docId: string
  downloadUrl: string
  senderPublicKey?: string | null
  wrappedDekJson?: string | null
}

export default function PartnerDocumentsPage() {
  const [documents, setDocuments] = useState<DocumentItem[]>([])
  const [fingerprint, setFingerprint] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [registeringKey, setRegisteringKey] = useState(false)
  const [busyDocId, setBusyDocId] = useState<string | null>(null)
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

  const handleDecryptAndDownload = async (doc: DocumentItem) => {
    setBusyDocId(doc.docId)
    setFeedback(null)
    try {
      const { keyPair } = await getOrCreateSessionE2eeKey()
      const bundle = await partnerApiFetch<DownloadBundle>(
        `/api/parceiro/documents/${doc.docId}/download-url`,
      )
      const cipherResp = await fetch(bundle.downloadUrl)
      if (!cipherResp.ok) {
        throw new Error('Falha ao baixar arquivo criptografado do Blind Relay.')
      }
      const cipherBytes = await cipherResp.arrayBuffer()
      if (!bundle.senderPublicKey || !bundle.wrappedDekJson) {
        throw new Error('Metadados E2EE incompletos para descriptografia local.')
      }
      const plainBytes = await decryptRelayPayload({
        privateKey: keyPair.privateKey,
        senderPublicKeyB64: bundle.senderPublicKey,
        wrappedDekJson: bundle.wrappedDekJson,
        ciphertextBytes: cipherBytes,
      })

      const blob = new Blob([plainBytes], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `documento-${doc.docId.slice(0, 8)}.pdf`
      a.click()
      URL.revokeObjectURL(url)

      await partnerApiFetch(`/api/parceiro/documents/${doc.docId}/ack`, {
        method: 'POST',
        body: JSON.stringify({ status: 'DOWNLOADED' }),
      })
      setFeedback({ type: 'ok', text: 'Documento descriptografado localmente via WebCrypto.' })
      await loadDocuments()
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao descriptografar documento.',
      })
    } finally {
      setBusyDocId(null)
    }
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Documentos E2EE (Zero-Knowledge)</h1>
          <p className="text-sm text-slate-500">
            Descriptografia 100% no navegador via WebCrypto (ECDH P-256 + AES-GCM).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => void handlePublishSessionKey()}
            disabled={registeringKey}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00695C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00554A] disabled:opacity-50"
          >
            <KeyRound size={14} />
            {registeringKey ? 'Publicando...' : 'Ativar Chave E2EE da Sessão'}
          </button>
          <button
            onClick={() => void loadDocuments()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={14} />
            Atualizar
          </button>
        </div>
      </div>

      {fingerprint && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-900">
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
                    <button
                      disabled={busyDocId === doc.docId}
                      onClick={() => void handleDecryptAndDownload(doc)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#00695C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#00554A] disabled:opacity-50"
                    >
                      <Download size={14} />
                      {busyDocId === doc.docId ? 'Descriptografando...' : 'Descriptografar & Baixar'}
                    </button>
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
    </div>
  )
}
