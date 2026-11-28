'use client'

/**
 * Painel do cofre Zero-Knowledge (BYOS) do portal do parceiro.
 *
 * Auto-suficiente (sem props). Fluxo:
 * 1. sem cofre → cria com passphrase (mín. 12), publica só a config pública
 *    e mostra o código de recuperação UMA única vez;
 * 2. cofre existente → desbloqueia com passphrase ou código de recuperação;
 *    a KEK fica apenas na memória do navegador (recarregar exige desbloquear);
 * 3. desbloqueado → seleciona paciente, decifra documentos do Blind Relay
 *    localmente, re-cifra no cofre e sobe o envelope ao Google Drive;
 * 4. lista o que está no Drive, decifra/baixa localmente ou exclui.
 *
 * Em nenhum momento plaintext, passphrase, KEK ou DEK chegam ao servidor.
 */

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  FileLock2,
  HardDrive,
  KeyRound,
  Loader2,
  Lock,
  LockOpen,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'
import TechnicalInfo from '@/components/TechnicalInfo'
import { decryptRelayPayload, getOrCreateSessionE2eeKey } from '@/lib/partner-e2ee'
import {
  createVault,
  unlockVaultWithPassphrase,
  unlockVaultWithRecoveryCode,
  type VaultConfig,
  type VaultManifest,
  type VaultManifestEntry,
} from '@/lib/partner-vault-e2ee'
import {
  VAULT_MANIFEST_FILE_NAME,
  clearVaultSession,
  deleteFromVault,
  downloadFromVault,
  getPatientDrive,
  getVaultConfig,
  isVaultUnlocked,
  loadVaultManifest,
  saveToVault,
  saveVaultConfig,
  setUnlockedVault,
} from '@/lib/partner-vault-session'

interface Participant {
  patientUserId: string
  displayName?: string | null
  email?: string | null
}

interface RelayDocument {
  docId: string
  patientUserId: string
  patientName?: string | null
  docKind: string
  status?: string
  ciphertextSizeBytes: number
  ownerKeyFingerprint?: string | null
  committedAt?: string | null
  expiresAt?: string
}

interface DriveFile {
  fileId: string
  name: string
  sizeBytes: number
  modifiedAt: string | null
}

type Feedback = { type: 'ok' | 'err'; text: string } | null
type Phase = 'loading' | 'setup' | 'recovery' | 'locked' | 'unlocked'

const PRIMARY_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--partner-primary)] px-4 py-2 text-sm font-semibold text-[var(--partner-primary-fg)] transition hover:bg-[var(--partner-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--partner-primary-ring)] disabled:cursor-not-allowed disabled:opacity-50'

const SECONDARY_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--partner-primary-border)] bg-[var(--partner-primary-soft)] px-4 py-2 text-sm font-semibold text-[var(--partner-primary)] transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--partner-primary-ring)] disabled:cursor-not-allowed disabled:opacity-50'

const DANGER_BUTTON =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300 disabled:cursor-not-allowed disabled:opacity-50'

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--partner-primary-border)] focus:outline-none focus:ring-2 focus:ring-[var(--partner-primary-ring)]'

const MIN_PASSPHRASE_LENGTH = 12
const DOC_SUFFIX = '.braga.enc'

function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback
}

function formatBytes(value: number): string {
  if (!Number.isFinite(value) || value <= 0) return '—'
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleString('pt-BR')
}

const DOCUMENT_KIND_LABELS: Record<string, string> = {
  HEALTH_METRICS_PDF: 'Relatório de saúde',
  PRE_CONSULTATION_PDF: 'Preparação para consulta',
  EXAMS_ORGANIZER_PDF: 'Organização de exames',
}

function documentKindLabel(kind: string): string {
  return DOCUMENT_KIND_LABELS[kind] || 'Documento do paciente'
}

function safeDownloadName(value: string, fallback: string): string {
  const cleaned = value.replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 120)
  return cleaned || fallback
}

function parseDocIdFromFileName(fileName: string): string | null {
  if (!fileName.endsWith(DOC_SUFFIX)) return null
  const docId = fileName.slice(0, -DOC_SUFFIX.length)
  return /^[A-Za-z0-9_-]{1,128}$/.test(docId) ? docId : null
}

function friendlyNameFor(doc: RelayDocument): string {
  const kind = doc.docKind?.trim() || 'documento'
  const patient = doc.patientName?.trim()
  const date = doc.committedAt ? new Date(doc.committedAt).toLocaleDateString('pt-BR') : ''
  const parts = [kind]
  if (patient) parts.push(patient)
  if (date) parts.push(date)
  return `${parts.join(' — ')}.pdf`
}

export default function PartnerVaultPanel() {
  const [phase, setPhase] = useState<Phase>('loading')
  const [config, setConfig] = useState<VaultConfig | null>(null)
  const [passphrase, setPassphrase] = useState('')
  const [confirmPassphrase, setConfirmPassphrase] = useState('')
  const [unlockMode, setUnlockMode] = useState<'passphrase' | 'recovery'>('passphrase')
  const [recoveryInput, setRecoveryInput] = useState('')
  const [recoveryCode, setRecoveryCode] = useState<string | null>(null)
  const [recoveryAck, setRecoveryAck] = useState(false)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [busy, setBusy] = useState(false)

  const [programId, setProgramId] = useState<string | null>(null)
  const [participants, setParticipants] = useState<Participant[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [relayDocs, setRelayDocs] = useState<RelayDocument[]>([])
  const [manifest, setManifest] = useState<VaultManifest | null>(null)
  const [driveFiles, setDriveFiles] = useState<DriveFile[]>([])
  const [dataLoading, setDataLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [driveError, setDriveError] = useState<string | null>(null)
  const [busyDocId, setBusyDocId] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  // KEK recém-criada aguardando o operador confirmar que guardou o código.
  const pendingKekRef = useRef<CryptoKey | null>(null)
  // Evita reexecutar o bootstrap quando `init` é recriado (ex.: troca de paciente).
  const initializedRef = useRef(false)

  const loadDrive = useCallback(async (pid: string, patientId: string) => {
    setDriveError(null)
    try {
      const drive = await getPatientDrive(patientId)
      setDriveFiles(drive.files)
      const { manifest: loadedManifest } = await loadVaultManifest({
        programId: pid,
        patientId,
        drive,
      })
      setManifest(loadedManifest)
    } catch (err) {
      setDriveFiles([])
      setManifest(null)
      setDriveError(
        errorMessage(
          err,
          'Não foi possível acessar o Google Drive. Conecte o Drive no painel de armazenamento.',
        ),
      )
    }
  }, [])

  const loadWorkspace = useCallback(
    async (patientIdArg?: string) => {
      setDataLoading(true)
      setLoadError(null)
      try {
        let pid = programId
        if (!pid) {
          const programRes = await partnerApiFetch<{
            program?: { programId?: string | null } | null
          }>('/api/parceiro/program')
          pid = programRes?.program?.programId || null
          if (!pid) throw new Error('Não foi possível identificar o programa da clínica.')
          setProgramId(pid)
        }

        const [participantsRes, documentsRes] = await Promise.all([
          partnerApiFetch<{ participants?: Participant[] }>('/api/parceiro/participants'),
          partnerApiFetch<{ documents?: RelayDocument[] }>('/api/parceiro/documents'),
        ])
        const list = participantsRes.participants || []
        setParticipants(list)
        setRelayDocs(documentsRes.documents || [])

        const target = patientIdArg || selectedPatientId || list[0]?.patientUserId || ''
        if (target) {
          setSelectedPatientId(target)
          await loadDrive(pid, target)
        }
      } catch (err) {
        setLoadError(errorMessage(err, 'Não foi possível carregar os dados do cofre.'))
      } finally {
        setDataLoading(false)
      }
    },
    [programId, selectedPatientId, loadDrive],
  )

  const init = useCallback(async () => {
    setPhase('loading')
    setFeedback(null)
    try {
      const loadedConfig = await getVaultConfig()
      setConfig(loadedConfig)
      if (!loadedConfig) {
        setPhase('setup')
        return
      }
      if (isVaultUnlocked()) {
        setPhase('unlocked')
        await loadWorkspace()
        return
      }
      setPhase('locked')
    } catch (err) {
      setPhase('locked')
      setFeedback({
        type: 'err',
        text: errorMessage(err, 'Não foi possível consultar a configuração do cofre.'),
      })
    }
  }, [loadWorkspace])

  useEffect(() => {
    if (initializedRef.current) return
    initializedRef.current = true
    void Promise.resolve().then(() => {
      void init()
    })
  }, [init])

  const handleCreateVault = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFeedback(null)
    if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
      setFeedback({
        type: 'err',
        text: `A senha do cofre precisa ter pelo menos ${MIN_PASSPHRASE_LENGTH} caracteres.`,
      })
      return
    }
    if (passphrase !== confirmPassphrase) {
      setFeedback({ type: 'err', text: 'A confirmação não confere com a senha do cofre.' })
      return
    }

    setBusy(true)
    try {
      const created = await createVault(passphrase)
      // Persistimos a config pública; a KEK continua pareada com a config
      // local (nunca dependemos do eco do gateway para desbloquear).
      await saveVaultConfig(created.config)
      pendingKekRef.current = created.kek
      setConfig(created.config)
      setRecoveryCode(created.recoveryCode)
      setRecoveryAck(false)
      setCopied(false)
      setPassphrase('')
      setConfirmPassphrase('')
      setPhase('recovery')
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err, 'Não foi possível criar o cofre.') })
    } finally {
      setBusy(false)
    }
  }

  const handleCopyRecovery = async () => {
    if (!recoveryCode) return
    try {
      await navigator.clipboard.writeText(recoveryCode)
      setCopied(true)
    } catch {
      setFeedback({
        type: 'err',
        text: 'Não foi possível copiar automaticamente. Selecione o código e copie manualmente.',
      })
    }
  }

  const handleConfirmRecovery = async () => {
    if (!recoveryAck || !pendingKekRef.current || !config) return
    setUnlockedVault({
      kek: pendingKekRef.current,
      config,
      method: 'passphrase',
      unlockedAt: Date.now(),
    })
    pendingKekRef.current = null
    setRecoveryCode(null)
    setPhase('unlocked')
    setFeedback({
      type: 'ok',
      text: 'Cofre criado e desbloqueado. A chave fica apenas na memória deste navegador.',
    })
    await loadWorkspace()
  }

  const handleUnlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!config) return
    setFeedback(null)
    setBusy(true)
    try {
      const kek =
        unlockMode === 'passphrase'
          ? await unlockVaultWithPassphrase(config, passphrase)
          : await unlockVaultWithRecoveryCode(config, recoveryInput)
      setUnlockedVault({ kek, config, method: unlockMode, unlockedAt: Date.now() })
      setPassphrase('')
      setRecoveryInput('')
      setPhase('unlocked')
      setFeedback({ type: 'ok', text: 'Cofre desbloqueado nesta sessão do navegador.' })
      await loadWorkspace()
    } catch {
      setFeedback({
        type: 'err',
        text:
          unlockMode === 'passphrase'
            ? 'Não foi possível desbloquear: a senha do cofre está incorreta.'
            : 'Não foi possível desbloquear com esse código de recuperação. Confira o código e tente novamente.',
      })
    } finally {
      setBusy(false)
    }
  }

  const handleLock = () => {
    clearVaultSession()
    setConfig(null)
    setParticipants([])
    setRelayDocs([])
    setManifest(null)
    setDriveFiles([])
    setSelectedPatientId('')
    setProgramId(null)
    setFeedback(null)
    setPhase('locked')
    void init()
  }

  const handleSelectPatient = (patientId: string) => {
    setSelectedPatientId(patientId)
    setFeedback(null)
    if (programId) void loadDrive(programId, patientId)
  }

  const handleSaveDoc = async (doc: RelayDocument) => {
    if (!programId || !selectedPatientId) return
    setBusyDocId(doc.docId)
    setFeedback(null)
    try {
      const sessionKey = await getOrCreateSessionE2eeKey()
      if (
        doc.ownerKeyFingerprint &&
        !doc.ownerKeyFingerprint.startsWith(sessionKey.fingerprintShort) &&
        !sessionKey.fingerprintShort.startsWith(doc.ownerKeyFingerprint)
      ) {
        throw new Error(
          'Este arquivo foi enviado para uma proteção antiga. Solicite uma nova cópia para conseguir guardá-lo.',
        )
      }

      const bundle = await partnerApiFetch<{
        senderPublicKey?: string | null
        wrappedDekJson?: string | null
      }>(`/api/parceiro/documents/${doc.docId}/download-url`)
      if (!bundle.senderPublicKey || !bundle.wrappedDekJson) {
        throw new Error('Este documento está incompleto. Solicite uma nova cópia.')
      }

      const ciphertextResponse = await fetch(
        `/api/parceiro/documents/${doc.docId}/ciphertext`,
        { credentials: 'same-origin', cache: 'no-store' },
      )
      if (!ciphertextResponse.ok) {
        const data = (await ciphertextResponse.json().catch(() => null)) as {
          detail?: unknown
        } | null
        throw new Error(
          data && typeof data.detail === 'string'
            ? data.detail
            : 'Não foi possível obter o documento. Tente novamente em alguns instantes.',
        )
      }

      let plaintext: ArrayBuffer
      try {
        plaintext = await decryptRelayPayload({
          privateKey: sessionKey.keyPair.privateKey,
          senderPublicKeyB64: bundle.senderPublicKey,
          wrappedDekJson: bundle.wrappedDekJson,
          ciphertextBytes: await ciphertextResponse.arrayBuffer(),
        })
      } catch {
        throw new Error(
          'Este documento não pode ser aberto neste navegador. Solicite uma nova cópia.',
        )
      }

      const saved = await saveToVault({
        programId,
        patientId: selectedPatientId,
        docId: doc.docId,
        docKind: doc.docKind || 'documento',
        friendlyName: friendlyNameFor(doc),
        plaintext,
      })

      // Só depois de o envelope e o manifesto estarem no Drive é que o
      // documento é confirmado (ACK) no Blind Relay.
      await partnerApiFetch(`/api/parceiro/documents/${doc.docId}/ack`, {
        method: 'POST',
        body: JSON.stringify({ status: 'DOWNLOADED' }),
      })

      setManifest(saved.manifest)
      // Só atualiza a lista de arquivos: o manifesto retornado já é autoritativo.
      try {
        const drive = await getPatientDrive(selectedPatientId)
        setDriveFiles(drive.files)
      } catch {
        // Listagem eventualmente atrasada não invalida o documento já salvo.
      }
      const documentsRes = await partnerApiFetch<{ documents?: RelayDocument[] }>(
        '/api/parceiro/documents',
      )
      setRelayDocs(documentsRes.documents || [])
      setFeedback({
        type: 'ok',
        text: 'Documento protegido e guardado no Google Drive.',
      })
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err, 'Não foi possível guardar o documento no cofre.') })
    } finally {
      setBusyDocId(null)
    }
  }

  const handleDownloadDriveDoc = async (docId: string, friendlyName: string) => {
    if (!programId || !selectedPatientId) return
    setBusyDocId(docId)
    setFeedback(null)
    try {
      const plaintext = await downloadFromVault({
        programId,
        patientId: selectedPatientId,
        docId,
      })
      const blob = new Blob([plaintext], { type: 'application/pdf' })
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = objectUrl
      anchor.download = safeDownloadName(friendlyName, `${docId}.pdf`)
      anchor.click()
      URL.revokeObjectURL(objectUrl)
      setFeedback({ type: 'ok', text: 'Documento baixado com segurança.' })
    } catch (err) {
      setFeedback({
        type: 'err',
        text: errorMessage(
          err,
          'Não foi possível decifrar o documento. O cofre ou o envelope podem estar incorretos.',
        ),
      })
    } finally {
      setBusyDocId(null)
    }
  }

  const handleDeleteDriveDoc = async (docId: string) => {
    if (!programId || !selectedPatientId) return
    if (
      !window.confirm(
        'Excluir este documento do Google Drive? Esta ação não pode ser desfeita.',
      )
    ) {
      return
    }
    setBusyDocId(docId)
    setFeedback(null)
    try {
      const updated = await deleteFromVault({
        programId,
        patientId: selectedPatientId,
        docId,
      })
      setManifest(updated)
      try {
        const drive = await getPatientDrive(selectedPatientId)
        setDriveFiles(drive.files)
      } catch {
        // mantém a lista anterior; a exclusão já foi confirmada pela API
      }
      setFeedback({ type: 'ok', text: 'Documento removido do Google Drive.' })
    } catch (err) {
      setFeedback({ type: 'err', text: errorMessage(err, 'Não foi possível excluir o documento do Google Drive.') })
    } finally {
      setBusyDocId(null)
    }
  }

  const reloadDrive = () => {
    if (programId && selectedPatientId) void loadDrive(programId, selectedPatientId)
  }

  if (phase === 'loading') {
    return (
      <section aria-labelledby="partner-vault-title" className="max-w-3xl">
        <h2 id="partner-vault-title" className="sr-only">
          Cofre de documentos
        </h2>
        <p className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" />
          Consultando o cofre…
        </p>
      </section>
    )
  }

  return (
    <section aria-labelledby="partner-vault-title" className="max-w-4xl space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            aria-hidden="true"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[var(--partner-primary-border)] bg-[var(--partner-primary-soft)] text-[var(--partner-primary)]"
          >
            <ShieldCheck size={20} />
          </span>
          <div>
            <h2 id="partner-vault-title" className="text-lg font-bold text-slate-900">
              Cofre de documentos
            </h2>
            <div className="text-sm text-slate-500">
              <p>
                Seus arquivos ficam protegidos e somente pessoas autorizadas da clínica podem
                abri-los.
              </p>
              <TechnicalInfo>
                O cofre usa proteção Zero-Knowledge: criptografia e abertura acontecem neste
                navegador, sem enviar a senha ou a chave de acesso ao servidor.
              </TechnicalInfo>
            </div>
          </div>
        </div>
        {phase === 'unlocked' && (
          <button type="button" onClick={handleLock} className={SECONDARY_BUTTON}>
            <Lock size={15} />
            Bloquear cofre
          </button>
        )}
      </header>

      <div aria-live="polite" className="space-y-2">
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
        {loadError && (
          <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {loadError}
          </div>
        )}
      </div>

      {phase === 'setup' && (
        <form
          onSubmit={(event) => void handleCreateVault(event)}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <p className="text-sm text-slate-600">
            Crie uma senha forte para proteger o cofre, com pelo menos{' '}
            {MIN_PASSPHRASE_LENGTH} caracteres. Essa senha não é enviada ao portal.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="vault-passphrase" className="mb-1 block text-sm font-semibold text-slate-700">
                Senha do cofre
              </label>
              <input
                id="vault-passphrase"
                type="password"
                required
                minLength={MIN_PASSPHRASE_LENGTH}
                autoComplete="new-password"
                className={INPUT_CLASS}
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="vault-passphrase-confirm" className="mb-1 block text-sm font-semibold text-slate-700">
                Confirmar senha
              </label>
              <input
                id="vault-passphrase-confirm"
                type="password"
                required
                minLength={MIN_PASSPHRASE_LENGTH}
                autoComplete="new-password"
                className={INPUT_CLASS}
                value={confirmPassphrase}
                onChange={(event) => setConfirmPassphrase(event.target.value)}
              />
            </div>
          </div>
          <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <KeyRound size={15} />}
            {busy ? 'Criando cofre…' : 'Criar cofre'}
          </button>
        </form>
      )}

      {phase === 'recovery' && recoveryCode && (
        <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
            <KeyRound size={16} />
            Guarde o código de recuperação agora
          </p>
          <p className="text-sm text-amber-900">
            Este código é a única forma de recuperar o cofre se a senha for esquecida. Ele
            não será exibido novamente.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="select-all break-all rounded-xl border border-amber-300 bg-white px-3 py-2 font-mono text-sm text-slate-900">
              {recoveryCode}
            </code>
            <button type="button" onClick={() => void handleCopyRecovery()} className={SECONDARY_BUTTON}>
              <Copy size={15} />
              {copied ? 'Copiado' : 'Copiar'}
            </button>
          </div>
          <label className="flex items-start gap-2 text-sm text-amber-900">
            <input
              type="checkbox"
              className="mt-1"
              checked={recoveryAck}
              onChange={(event) => setRecoveryAck(event.target.checked)}
            />
            <span>Guardei o código de recuperação em local seguro e entendo que ele não será mostrado de novo.</span>
          </label>
          <button
            type="button"
            disabled={!recoveryAck}
            onClick={() => void handleConfirmRecovery()}
            className={PRIMARY_BUTTON}
          >
            <LockOpen size={15} />
            Continuar para o cofre
          </button>
        </div>
      )}

      {phase === 'locked' && (
        <form
          onSubmit={(event) => void handleUnlock(event)}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
        >
          <p className="text-sm text-slate-600">
            O cofre está bloqueado. Desbloqueie nesta sessão do navegador — ao recarregar a
            página será preciso desbloquear novamente.
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Forma de desbloqueio">
            <button
              type="button"
              onClick={() => setUnlockMode('passphrase')}
              aria-pressed={unlockMode === 'passphrase'}
              className={unlockMode === 'passphrase' ? PRIMARY_BUTTON : SECONDARY_BUTTON}
            >
              <KeyRound size={15} />
              Senha do cofre
            </button>
            <button
              type="button"
              onClick={() => setUnlockMode('recovery')}
              aria-pressed={unlockMode === 'recovery'}
              className={unlockMode === 'recovery' ? PRIMARY_BUTTON : SECONDARY_BUTTON}
            >
              <ShieldCheck size={15} />
              Código de recuperação
            </button>
          </div>
          {unlockMode === 'passphrase' ? (
            <div>
              <label htmlFor="vault-unlock-passphrase" className="mb-1 block text-sm font-semibold text-slate-700">
                Senha do cofre
              </label>
              <input
                id="vault-unlock-passphrase"
                type="password"
                required
                autoComplete="current-password"
                className={INPUT_CLASS}
                value={passphrase}
                onChange={(event) => setPassphrase(event.target.value)}
              />
            </div>
          ) : (
            <div>
              <label htmlFor="vault-unlock-recovery" className="mb-1 block text-sm font-semibold text-slate-700">
                Código de recuperação
              </label>
              <input
                id="vault-unlock-recovery"
                type="text"
                required
                autoComplete="off"
                spellCheck={false}
                placeholder="XXXXX-XXXXX-XXXXX-XXXXX-XXXXX-XXXXX"
                className={`${INPUT_CLASS} font-mono`}
                value={recoveryInput}
                onChange={(event) => setRecoveryInput(event.target.value)}
              />
            </div>
          )}
          <button type="submit" disabled={busy} className={PRIMARY_BUTTON}>
            {busy ? <Loader2 size={15} className="animate-spin" /> : <LockOpen size={15} />}
            {busy ? 'Desbloqueando…' : 'Desbloquear cofre'}
          </button>
        </form>
      )}

      {phase === 'unlocked' && (
        <div className="space-y-4">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Users size={16} className="text-slate-400" />
                Paciente
              </div>
              <button
                type="button"
                onClick={() => void loadWorkspace()}
                disabled={dataLoading}
                className={SECONDARY_BUTTON}
              >
                <RefreshCw size={15} className={dataLoading ? 'animate-spin' : ''} />
                Atualizar
              </button>
            </div>
            {participants.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhum participante encontrado para esta clínica.</p>
            ) : (
              <div>
                <label htmlFor="vault-patient" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Selecione o paciente
                </label>
                <select
                  id="vault-patient"
                  className={INPUT_CLASS}
                  value={selectedPatientId}
                  onChange={(event) => handleSelectPatient(event.target.value)}
                >
                  {participants.map((participant) => (
                    <option key={participant.patientUserId} value={participant.patientUserId}>
                      {participant.displayName?.trim() || participant.email || participant.patientUserId}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <FileLock2 size={16} className="text-slate-400" />
              Documentos aguardando armazenamento
            </div>
            {relayDocs.filter((doc) => doc.patientUserId === selectedPatientId).length === 0 ? (
              <p className="text-sm text-slate-500">
                Nenhum documento deste paciente aguardando armazenamento.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {relayDocs
                  .filter((doc) => doc.patientUserId === selectedPatientId)
                  .map((doc) => {
                    const alreadySaved = !!manifest?.entries.some(
                      (entry) => entry.docId === doc.docId,
                    )
                    const effectiveStatus = doc.status || 'READY_FOR_PICKUP'
                    const isBusy = busyDocId === doc.docId
                    return (
                      <li key={doc.docId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {documentKindLabel(doc.docKind)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {formatBytes(doc.ciphertextSizeBytes)} ·{' '}
                            {doc.committedAt ? formatDate(doc.committedAt) : 'data indisponível'}
                          </p>
                        </div>
                        {alreadySaved ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 size={14} />
                            Já guardado no Drive
                          </span>
                        ) : effectiveStatus !== 'READY_FOR_PICKUP' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                            <CheckCircle2 size={14} />
                            Recebido com segurança
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleSaveDoc(doc)}
                            disabled={isBusy}
                            className={PRIMARY_BUTTON}
                          >
                            {isBusy ? (
                              <Loader2 size={15} className="animate-spin" />
                            ) : (
                              <Save size={15} />
                            )}
                            {isBusy ? 'Guardando…' : 'Guardar no Google Drive'}
                          </button>
                        )}
                      </li>
                    )
                  })}
              </ul>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <HardDrive size={16} className="text-slate-400" />
                Documentos no Google Drive
              </div>
              <button
                type="button"
                onClick={reloadDrive}
                disabled={!programId || !selectedPatientId || dataLoading}
                className={SECONDARY_BUTTON}
              >
                <RefreshCw size={15} />
                Recarregar
              </button>
            </div>

            {driveError ? (
              <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {driveError}
              </p>
            ) : driveRows(manifest, driveFiles).length === 0 ? (
              <p className="text-sm text-slate-500">
                Nenhum documento deste paciente está no Google Drive ainda.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {driveRows(manifest, driveFiles).map((row) => {
                  const isBusy = busyDocId === row.docId
                  return (
                    <li key={row.docId} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {row.friendlyName || row.docId}
                        </p>
                        <p className="text-xs text-slate-500">
                          {row.docKind || 'documento'} · {formatBytes(row.sizeBytes)} ·{' '}
                          {formatDate(row.savedAtISO)}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleDownloadDriveDoc(row.docId, row.friendlyName)}
                          disabled={isBusy}
                          className={SECONDARY_BUTTON}
                        >
                          {isBusy ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                          Abrir/Baixar
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteDriveDoc(row.docId)}
                          disabled={isBusy}
                          className={DANGER_BUTTON}
                        >
                          <Trash2 size={14} />
                          Excluir
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="text-xs text-slate-500">
            <p>Os documentos permanecem protegidos antes de serem enviados ao Google Drive.</p>
            <TechnicalInfo>
              O arquivo é aberto e protegido novamente neste navegador. O conteúdo, a senha e a
              chave nunca são enviados ao portal. O índice técnico{' '}
              <code>{VAULT_MANIFEST_FILE_NAME}</code> também é protegido.
            </TechnicalInfo>
          </div>
        </div>
      )}
    </section>
  )
}

interface DriveRow {
  docId: string
  friendlyName: string
  docKind: string
  sizeBytes: number
  savedAtISO: string | null
}

/** Une o manifesto (fonte de nomes/ordem) com os arquivos realmente no Drive. */
function driveRows(manifest: VaultManifest | null, files: DriveFile[]): DriveRow[] {
  const entries: VaultManifestEntry[] = manifest?.entries ?? []
  if (entries.length > 0) {
    return entries.map((entry) => {
      const file = files.find((item) => item.name === `${entry.docId}${DOC_SUFFIX}`)
      return {
        docId: entry.docId,
        friendlyName: entry.friendlyName,
        docKind: entry.docKind,
        sizeBytes: file?.sizeBytes ?? entry.fileSizeBytes,
        savedAtISO: entry.savedAtISO,
      }
    })
  }

  // Sem manifesto (ex.: Drive preenchido por outra sessão), inferimos pelos nomes.
  return files
    .map((file) => {
      const docId = parseDocIdFromFileName(file.name)
      if (!docId) return null
      return {
        docId,
        friendlyName: file.name,
        docKind: 'documento',
        sizeBytes: file.sizeBytes,
        savedAtISO: file.modifiedAt,
      }
    })
    .filter((row): row is DriveRow => row !== null)
}
