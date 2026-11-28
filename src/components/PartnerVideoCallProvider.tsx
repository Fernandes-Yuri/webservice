'use client'

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import {
  Room,
  RoomEvent,
  Track,
  type LocalTrack,
  type LocalTrackPublication,
  type RemoteTrack,
} from 'livekit-client'
import { Maximize2, Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'

export interface VideoCallSession {
  callId: string
  roomName: string
  livekitUrl: string
  token: string
  status: string
  maxDurationSeconds: number
}

interface PartnerVideoCallContextValue {
  call: VideoCallSession | null
  activeAppointmentId: string | null
  activePatientId: string | null
  connected: boolean
  micEnabled: boolean
  camEnabled: boolean
  localVideoTrack: LocalTrack | null
  remoteVideoTrack: RemoteTrack | null
  connectToSession: (
    session: VideoCallSession,
    appointmentId: string,
    patientId: string,
  ) => Promise<void>
  toggleMic: () => Promise<void>
  toggleCam: () => Promise<void>
  endCall: (redirectToAgenda?: boolean) => Promise<void>
}

const PartnerVideoCallContext = createContext<PartnerVideoCallContextValue | null>(null)

export function usePartnerVideoCall() {
  const ctx = useContext(PartnerVideoCallContext)
  if (!ctx) {
    throw new Error('usePartnerVideoCall must be used inside PartnerVideoCallProvider')
  }
  return ctx
}

export default function PartnerVideoCallProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()

  const [call, setCall] = useState<VideoCallSession | null>(null)
  const [activeAppointmentId, setActiveAppointmentId] = useState<string | null>(null)
  const [activePatientId, setActivePatientId] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const [micEnabled, setMicEnabled] = useState(true)
  const [camEnabled, setCamEnabled] = useState(true)
  const [localVideoTrack, setLocalVideoTrack] = useState<LocalTrack | null>(null)
  const [remoteVideoTrack, setRemoteVideoTrack] = useState<RemoteTrack | null>(null)

  const roomRef = useRef<Room | null>(null)
  const audioElementsRef = useRef<HTMLMediaElement[]>([])
  const floatingVideoRef = useRef<HTMLVideoElement | null>(null)

  const isOnVideoPage = pathname.startsWith('/parceiro/video')
  const showFloatingPiP = connected && !isOnVideoPage

  useEffect(() => {
    return () => {
      audioElementsRef.current.forEach((el) => el.remove())
      audioElementsRef.current = []
      if (roomRef.current) {
        void roomRef.current.disconnect()
      }
    }
  }, [])

  // Anexa o vídeo remoto (ou local como fallback) na janela flutuante quando o usuário navega pelo portal.
  useEffect(() => {
    const el = floatingVideoRef.current
    if (!showFloatingPiP || !el) return
    const track = remoteVideoTrack ?? localVideoTrack
    if (!track) return
    track.attach(el)
    return () => {
      track.detach(el)
    }
  }, [showFloatingPiP, remoteVideoTrack, localVideoTrack])

  const connectToSession = useCallback(
    async (session: VideoCallSession, appointmentId: string, patientId: string) => {
      if (roomRef.current) {
        await roomRef.current.disconnect().catch(() => null)
        roomRef.current = null
      }
      audioElementsRef.current.forEach((el) => el.remove())
      audioElementsRef.current = []

      setCall(session)
      setActiveAppointmentId(appointmentId)
      setActivePatientId(patientId)

      const room = new Room({
        adaptiveStream: false,
        dynacast: true,
      })
      roomRef.current = room

      room.on(RoomEvent.TrackSubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Video) {
          setRemoteVideoTrack(track)
        } else if (track.kind === Track.Kind.Audio) {
          const el = track.attach()
          document.body.appendChild(el)
          audioElementsRef.current.push(el)
        }
      })

      room.on(RoomEvent.TrackUnsubscribed, (track: RemoteTrack) => {
        if (track.kind === Track.Kind.Video) {
          setRemoteVideoTrack((prev) => (prev === track ? null : prev))
        }
        track.detach().forEach((el) => el.remove())
      })

      room.on(RoomEvent.LocalTrackPublished, (publication: LocalTrackPublication) => {
        if (publication.source === Track.Source.Camera && publication.track) {
          setLocalVideoTrack(publication.track)
        }
      })

      room.on(RoomEvent.LocalTrackUnpublished, (publication: LocalTrackPublication) => {
        if (publication.source === Track.Source.Camera) {
          setLocalVideoTrack(null)
        }
      })

      room.on(RoomEvent.Disconnected, () => {
        setConnected(false)
        setLocalVideoTrack(null)
        setRemoteVideoTrack(null)
        setCall(null)
        setActiveAppointmentId(null)
        setActivePatientId(null)
      })

      await room.connect(session.livekitUrl, session.token)
      await room.localParticipant.enableCameraAndMicrophone()

      const camPub = room.localParticipant.getTrackPublication(Track.Source.Camera)
      setLocalVideoTrack(camPub?.videoTrack ?? null)
      setMicEnabled(true)
      setCamEnabled(true)
      setConnected(true)
    },
    [],
  )

  const toggleMic = useCallback(async () => {
    if (!roomRef.current) return
    const next = !micEnabled
    await roomRef.current.localParticipant.setMicrophoneEnabled(next)
    setMicEnabled(next)
  }, [micEnabled])

  const toggleCam = useCallback(async () => {
    if (!roomRef.current) return
    const next = !camEnabled
    await roomRef.current.localParticipant.setCameraEnabled(next)
    setCamEnabled(next)
  }, [camEnabled])

  const endCall = useCallback(
    async (redirectToAgenda = false) => {
      try {
        if (call) {
          await partnerApiFetch(`/api/parceiro/calls/${call.callId}/end`, {
            method: 'POST',
            body: JSON.stringify({ reason: 'ENDED_BY_PARTNER' }),
          }).catch(() => null)
        }
        if (roomRef.current) {
          await roomRef.current.disconnect()
          roomRef.current = null
        }
        audioElementsRef.current.forEach((el) => el.remove())
        audioElementsRef.current = []
      } finally {
        setConnected(false)
        setLocalVideoTrack(null)
        setRemoteVideoTrack(null)
        setCall(null)
        setActiveAppointmentId(null)
        setActivePatientId(null)
        if (redirectToAgenda) {
          router.push('/parceiro/agenda')
        }
      }
    },
    [call, router],
  )

  const openFullVideoRoom = () => {
    if (!activeAppointmentId) return
    const qs = activePatientId ? `?patientId=${encodeURIComponent(activePatientId)}` : ''
    router.push(`/parceiro/video/${activeAppointmentId}${qs}`)
  }

  return (
    <PartnerVideoCallContext.Provider
      value={{
        call,
        activeAppointmentId,
        activePatientId,
        connected,
        micEnabled,
        camEnabled,
        localVideoTrack,
        remoteVideoTrack,
        connectToSession,
        toggleMic,
        toggleCam,
        endCall,
      }}
    >
      {children}

      {showFloatingPiP && (
        <div
          role="region"
          aria-label="Chamada de vídeo em andamento"
          className="fixed bottom-4 right-4 z-50 w-72 overflow-hidden rounded-2xl bg-slate-900 text-white shadow-2xl ring-1 ring-white/20"
        >
          <div
            onClick={openFullVideoRoom}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') openFullVideoRoom()
            }}
            className="relative aspect-video w-full cursor-pointer bg-slate-800 group"
            title="Clique para voltar à sala de vídeo"
          >
            <video
              ref={floatingVideoRef}
              autoPlay
              playsInline
              muted={!remoteVideoTrack}
              className={`h-full w-full object-cover ${!remoteVideoTrack ? '-scale-x-100' : ''}`}
            />
            {!remoteVideoTrack && !localVideoTrack && (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-300">
                Chamada em andamento
              </div>
            )}
            <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/70 to-transparent px-3 py-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                {remoteVideoTrack ? 'Paciente ao vivo' : 'Chamada ativa'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-medium group-hover:bg-white/25">
                <Maximize2 size={11} />
                Expandir
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 bg-slate-950 px-3 py-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void toggleMic()}
                aria-label={micEnabled ? 'Silenciar microfone' : 'Ativar microfone'}
                className={`rounded-lg p-1.5 transition-colors ${
                  micEnabled ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                }`}
              >
                {micEnabled ? <Mic size={14} /> : <MicOff size={14} />}
              </button>
              <button
                type="button"
                onClick={() => void toggleCam()}
                aria-label={camEnabled ? 'Desligar câmera' : 'Ativar câmera'}
                className={`rounded-lg p-1.5 transition-colors ${
                  camEnabled ? 'bg-slate-800 text-white hover:bg-slate-700' : 'bg-red-500/20 text-red-300 hover:bg-red-500/30'
                }`}
              >
                {camEnabled ? <Video size={14} /> : <VideoOff size={14} />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => void endCall(false)}
              className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700"
            >
              <PhoneOff size={12} />
              Encerrar
            </button>
          </div>
        </div>
      )}
    </PartnerVideoCallContext.Provider>
  )
}
