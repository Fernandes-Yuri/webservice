'use client'

import { use, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Room, RoomEvent, Track, type RemoteTrack } from 'livekit-client'
import { Video, VideoOff, Mic, MicOff, PhoneOff, ShieldAlert, AlertCircle } from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'

interface VideoCallSession {
  callId: string
  roomName: string
  livekitUrl: string
  token: string
  status: string
  maxDurationSeconds: number
}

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
  const router = useRouter()
  const patientId = searchParams.get('patientId') || ''

  const [call, setCall] = useState<VideoCallSession | null>(null)
  const [connected, setConnected] = useState(false)
  const [micEnabled, setMicEnabled] = useState(true)
  const [camEnabled, setCamEnabled] = useState(true)
  const [cfmAccepted, setCfmAccepted] = useState(false)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const roomRef = useRef<Room | null>(null)
  const localVideoRef = useRef<HTMLVideoElement | null>(null)
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    return () => {
      if (roomRef.current) {
        void roomRef.current.disconnect()
      }
    }
  }, [])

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
      setCall(session)

      const room = new Room()
      roomRef.current = room

      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Video && remoteVideoRef.current) {
          track.attach(remoteVideoRef.current)
        } else if (track.kind === Track.Kind.Audio) {
          const el = track.attach()
          document.body.appendChild(el)
        }
      })

      room.on(RoomEvent.Disconnected, () => {
        setConnected(false)
      })

      await room.connect(session.livekitUrl, session.token)
      await room.localParticipant.enableCameraAndMicrophone()

      const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera)
      if (camPub?.videoTrack && localVideoRef.current) {
        camPub.videoTrack.attach(localVideoRef.current)
      }

      setConnected(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao iniciar sala de vídeo.')
    } finally {
      setStarting(false)
    }
  }

  const toggleMic = async () => {
    if (!roomRef.current) return
    const next = !micEnabled
    await roomRef.current.localParticipant.setMicrophoneEnabled(next)
    setMicEnabled(next)
  }

  const toggleCam = async () => {
    if (!roomRef.current) return
    const next = !camEnabled
    await roomRef.current.localParticipant.setCameraEnabled(next)
    setCamEnabled(next)
  }

  const endCall = async () => {
    try {
      if (call) {
        await partnerApiFetch(`/api/parceiro/calls/${call.callId}/end`, {
          method: 'POST',
          body: JSON.stringify({ reason: 'ENDED_BY_PARTNER' }),
        }).catch(() => null)
      }
      if (roomRef.current) {
        await roomRef.current.disconnect()
      }
    } finally {
      router.push('/parceiro/agenda')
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
              className="mt-1 h-4 w-4 rounded border-slate-300 text-[#00695C]"
            />
            <span>
              Confirmo que o atendimento segue as diretrizes da Resolução CFM nº 2.314/2022 e que
              a sala não realiza gravação de áudio/vídeo.
            </span>
          </label>

          <button
            disabled={!cfmAccepted || starting}
            onClick={() => void startAndJoinCall()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#00695C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#00554A] disabled:opacity-50"
          >
            <Video size={16} />
            {starting ? 'Conectando à sala LiveKit...' : 'Entrar na Sala de Vídeo'}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-900 overflow-hidden aspect-video relative">
              <video ref={remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
              <span className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-2.5 py-1 text-xs text-white">
                Paciente
              </span>
            </div>
            <div className="rounded-2xl bg-slate-800 overflow-hidden aspect-video relative">
              <video ref={localVideoRef} autoPlay muted playsInline className="w-full h-full object-cover" />
              <span className="absolute bottom-3 left-3 rounded-lg bg-black/60 px-2.5 py-1 text-xs text-white">
                Você (Clínica)
              </span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              onClick={() => void toggleMic()}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${
                micEnabled ? 'bg-slate-200 text-slate-800' : 'bg-red-100 text-red-700'
              }`}
            >
              {micEnabled ? <Mic size={16} /> : <MicOff size={16} />}
              {micEnabled ? 'Microfone Ativo' : 'Microfone Mudo'}
            </button>

            <button
              onClick={() => void toggleCam()}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold ${
                camEnabled ? 'bg-slate-200 text-slate-800' : 'bg-red-100 text-red-700'
              }`}
            >
              {camEnabled ? <Video size={16} /> : <VideoOff size={16} />}
              {camEnabled ? 'Câmera Ativa' : 'Câmera Desligada'}
            </button>

            <button
              onClick={() => void endCall()}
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
