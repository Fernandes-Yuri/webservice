'use client'

import { use, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  PhoneOff,
  ShieldAlert,
  AlertCircle,
  Maximize2,
  Minimize2,
  Maximize,
  Minimize,
} from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'
import {
  usePartnerVideoCall,
  type VideoCallSession,
} from '@/components/PartnerVideoCallProvider'
import PartnerCallHealthOverlay from '@/components/PartnerCallHealthOverlay'

interface ActiveCallResponse {
  call?: {
    callId?: string
    appointmentId?: string | null
    patientUserId?: string
  } | null
}

type VideoCallResponse = VideoCallSession | { call?: VideoCallSession | null }

function extractVideoSession(
  payload: VideoCallResponse | null | undefined,
): VideoCallSession | null {
  if (!payload || typeof payload !== 'object') return null
  const candidate =
    'call' in payload && payload.call ? payload.call : (payload as VideoCallSession)
  if (!candidate?.callId || !candidate?.livekitUrl || !candidate?.token) {
    return null
  }
  return candidate
}

export default function PartnerVideoRoomPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>
}) {
  const { appointmentId } = use(params)
  const searchParams = useSearchParams()
  const patientId = searchParams.get('patientId') || ''

  const {
    connected,
    micEnabled,
    camEnabled,
    localVideoTrack,
    remoteVideoTrack,
    activePatientId,
    connectToSession,
    toggleMic,
    toggleCam,
    endCall,
  } = usePartnerVideoCall()

  const [localExpanded, setLocalExpanded] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [cfmAccepted, setCfmAccepted] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const stageRef = useRef<HTMLDivElement | null>(null)
  const localVideoRef = useRef<HTMLVideoElement | null>(null)
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener('fullscreenchange', onFsChange)
    return () => document.removeEventListener('fullscreenchange', onFsChange)
  }, [])

  useEffect(() => {
    const el = localVideoRef.current
    if (!connected || !localVideoTrack || !el) return
    localVideoTrack.attach(el)
    return () => {
      localVideoTrack.detach(el)
    }
  }, [connected, localVideoTrack])

  useEffect(() => {
    const el = remoteVideoRef.current
    if (!connected || !remoteVideoTrack || !el) return
    remoteVideoTrack.attach(el)
    return () => {
      remoteVideoTrack.detach(el)
    }
  }, [connected, remoteVideoTrack])

  const startAndJoinCall = async () => {
    if (!patientId) {
      setError('Identificador do paciente ausente na URL.')
      return
    }
    setStarting(true)
    setError(null)
    try {
      let res: VideoCallResponse | null = null
      try {
        res = await partnerApiFetch<VideoCallResponse>('/api/parceiro/calls', {
          method: 'POST',
          body: JSON.stringify({
            patientUserId: patientId,
            appointmentId,
            requestFamily: false,
          }),
        })
      } catch (startErr) {
        // Se já houver chamada ativa para este programa/agendamento, tenta reconectar via /calls/active + /join.
        const active = await partnerApiFetch<ActiveCallResponse>('/api/parceiro/calls/active').catch(
          () => null,
        )
        const activeCallId = active?.call?.callId
        const matchesContext =
          activeCallId &&
          (!active?.call?.appointmentId || active.call.appointmentId === appointmentId) &&
          (!active?.call?.patientUserId || active.call.patientUserId === patientId)
        if (!matchesContext) {
          throw startErr
        }
        res = await partnerApiFetch<VideoCallResponse>(`/api/parceiro/calls/${activeCallId}/join`, {
          method: 'POST',
          body: JSON.stringify({ acceptConsent: true }),
        })
      }

      const session = extractVideoSession(res)
      if (!session) {
        throw new Error('Sessão de vídeo inválida retornada pelo servidor.')
      }

      await connectToSession(session, appointmentId, patientId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao iniciar sala de vídeo.')
    } finally {
      setStarting(false)
    }
  }

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await stageRef.current?.requestFullscreen()
      } else {
        await document.exitFullscreen()
      }
    } catch {
      // Ignora caso o navegador bloqueie fullscreen fora de gesto do usuário.
    }
  }

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Sala de Vídeo Web (LiveKit)</h1>
        <p className="text-sm text-slate-500">
          Agendamento <code className="font-mono">{appointmentId}</code> · Sem gravação em servidor.
        </p>
      </div>

      {/* Termo CFM 2.314/2022 + SAMU 192 */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3 text-xs text-amber-950">
        <ShieldAlert size={18} className="text-amber-700 mt-0.5 flex-shrink-0" />
        <div className="space-y-1">
          <p className="font-bold">
            Telemedicina — Resolução CFM nº 2.314/2022 & Emergências (SAMU 192)
          </p>
          <p>
            Em situações de urgência ou emergência médica, interrompa a chamada e oriente o
            paciente a acionar imediatamente o <strong>SAMU 192</strong> ou procurar o pronto-socorro
            mais próximo.
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertCircle size={16} />
          {error}
        </div>
      )}

      {!connected ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={cfmAccepted}
              onChange={(e) => setCfmAccepted(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 accent-[var(--partner-primary)]"
            />
            <span>
              Confirmo que o atendimento segue as diretrizes da Resolução CFM nº 2.314/2022 e que
              a sala não realiza gravação de áudio/vídeo.
            </span>
          </label>

          <button
            disabled={!cfmAccepted || starting}
            onClick={() => void startAndJoinCall()}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--partner-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--partner-primary-fg)] hover:bg-[var(--partner-primary-hover)] disabled:opacity-50"
          >
            <Video size={16} />
            {starting ? 'Conectando à sala LiveKit...' : 'Entrar na Sala de Vídeo'}
          </button>
        </div>
      ) : (
        <div
          ref={stageRef}
          className={
            isFullscreen
              ? 'flex h-screen w-screen flex-col justify-between bg-slate-950 p-4'
              : 'space-y-4'
          }
        >
          <div
            className={
              localExpanded
                ? `grid grid-cols-1 md:grid-cols-2 gap-4 ${isFullscreen ? 'flex-1 min-h-0' : ''}`
                : `relative ${isFullscreen ? 'flex-1 min-h-0' : ''}`
            }
          >
            <div
              className={`rounded-2xl bg-slate-900 overflow-hidden relative ${
                isFullscreen ? 'h-full w-full' : 'aspect-video'
              }`}
            >
              <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
              {!remoteVideoTrack && (
                <div className="absolute inset-0 flex items-center justify-center text-sm text-slate-300">
                  Aguardando vídeo do paciente...
                </div>
              )}
              <span className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-2.5 py-1 text-xs text-white">
                Paciente
              </span>
              <PartnerCallHealthOverlay
                key={activePatientId || patientId}
                patientId={activePatientId || patientId}
                active={connected}
              />
            </div>

            <div
              className={
                localExpanded
                  ? `rounded-2xl bg-slate-800 overflow-hidden relative ${
                      isFullscreen ? 'h-full w-full' : 'aspect-video'
                    }`
                  : 'absolute bottom-3 right-3 z-10 w-36 sm:w-48 aspect-video rounded-xl bg-slate-800 overflow-hidden shadow-lg ring-2 ring-white/80'
              }
            >
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover -scale-x-100"
              />
              {(!camEnabled || !localVideoTrack) && (
                <div className="absolute inset-0 flex items-center justify-center bg-slate-800/90 text-xs text-slate-300">
                  Câmera desligada
                </div>
              )}
              <button
                type="button"
                onClick={() => setLocalExpanded((prev) => !prev)}
                aria-label={localExpanded ? 'Minimizar prévia da clínica' : 'Expandir prévia da clínica'}
                title={localExpanded ? 'Minimizar prévia da clínica' : 'Expandir prévia da clínica'}
                className="absolute top-2 right-2 rounded-lg bg-black/60 p-1.5 text-white hover:bg-black/80 transition-colors"
              >
                {localExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
              <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-2 py-0.5 text-[11px] text-white">
                Você (Clínica)
              </span>
            </div>
          </div>

          <div
            className={`flex flex-wrap items-center justify-center gap-3 ${
              isFullscreen ? 'pt-3' : ''
            }`}
          >
            <button
              type="button"
              onClick={() => void toggleMic()}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${
                micEnabled ? 'bg-slate-200 text-slate-800' : 'bg-red-100 text-red-700'
              }`}
            >
              {micEnabled ? <Mic size={16} /> : <MicOff size={16} />}
              {micEnabled ? 'Microfone Ativo' : 'Microfone Mudo'}
            </button>

            <button
              type="button"
              onClick={() => void toggleCam()}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${
                camEnabled ? 'bg-slate-200 text-slate-800' : 'bg-red-100 text-red-700'
              }`}
            >
              {camEnabled ? <Video size={16} /> : <VideoOff size={16} />}
              {camEnabled ? 'Câmera Ativa' : 'Câmera Desligada'}
            </button>

            <button
              type="button"
              onClick={() => void toggleFullscreen()}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
            >
              {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
              {isFullscreen ? 'Sair da Tela Cheia' : 'Tela Cheia'}
            </button>

            <button
              type="button"
              onClick={() => void endCall(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              <PhoneOff size={16} />
              Encerrar Chamada
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
