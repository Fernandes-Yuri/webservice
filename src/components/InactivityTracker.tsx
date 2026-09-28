'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { ShieldAlert, Clock, RefreshCw } from 'lucide-react'

const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000 // 10 minutos
const WARNING_TIMEOUT_MS    = 8 * 60 * 1000  // aviso 2 min antes
const STORAGE_KEY           = 'braga_last_activity'
const THROTTLE_MS           = 3000

export default function InactivityTracker() {
  const [showWarning, setShowWarning] = useState(false)
  const [secondsRemaining, setSecondsRemaining] = useState(120)
  const router = useRouter()
  const lastThrottleRef = useRef(0)

  const resetActivity = useCallback(() => {
    const now = Date.now()
    if (now - lastThrottleRef.current > THROTTLE_MS) {
      lastThrottleRef.current = now
      if (typeof window !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, String(now))
      }
      setShowWarning(false)
    }
  }, [])

  // Logout sem Firebase — limpa sessionStorage e redireciona
  const performLogout = useCallback(() => {
    setShowWarning(false)
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY)
      sessionStorage.removeItem('braga_admin_token')
      sessionStorage.removeItem('braga_admin_auth')
    }
    router.push('/sign-in?reason=inactivity')
  }, [router])

  useEffect(() => {
    if (typeof window !== 'undefined' && !localStorage.getItem(STORAGE_KEY)) {
      localStorage.setItem(STORAGE_KEY, String(Date.now()))
    }

    const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click']
    events.forEach(ev => window.addEventListener(ev, resetActivity, { passive: true }))

    const interval = setInterval(() => {
      if (typeof window === 'undefined') return
      const stored = localStorage.getItem(STORAGE_KEY)
      if (!stored) {
        // Se a chave não existe mais, outra aba deslogou. 
        performLogout()
        return
      }

      const lastActivity = parseInt(stored, 10)
      const elapsed = Date.now() - lastActivity

      if (elapsed >= INACTIVITY_TIMEOUT_MS) {
        performLogout()
      } else if (elapsed >= WARNING_TIMEOUT_MS) {
        setShowWarning(true)
        setSecondsRemaining(Math.max(0, Math.ceil((INACTIVITY_TIMEOUT_MS - elapsed) / 1000)))
      } else {
        setShowWarning(false)
      }
    }, 1000)

    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        if (!e.newValue) {
          performLogout()
        } else {
          setShowWarning(false)
        }
      }
    }
    window.addEventListener('storage', handleStorage)

    return () => {
      events.forEach(ev => window.removeEventListener(ev, resetActivity))
      window.removeEventListener('storage', handleStorage)
      clearInterval(interval)
    }
  }, [resetActivity, performLogout])

  if (!showWarning) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-amber-100 p-6 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl flex items-center justify-center mx-auto"
          style={{ background: '#FFF8E1', color: '#B45309' }}>
          <ShieldAlert size={32} />
        </div>

        <div className="space-y-2">
          <h2 className="text-xl font-bold text-gray-900">Aviso de Inatividade</h2>
          <p className="text-sm text-gray-600">
            Para proteger dados clínicos sensíveis, sua sessão será encerrada em:
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-mono text-2xl font-bold"
          style={{ background: '#FFF8E1', color: '#B45309' }}>
          <Clock size={22} className="animate-pulse" />
          <span>
            {Math.floor(secondsRemaining / 60)}:
            {(secondsRemaining % 60).toString().padStart(2, '0')}
          </span>
        </div>

        <p className="text-xs text-gray-500">
          Mova o mouse ou clique em &quot;Continuar Conectado&quot; para manter a sessão.
        </p>

        <div className="pt-2 flex gap-3">
          <button
            onClick={performLogout}
            className="flex-1 py-2.5 px-4 rounded-xl border border-gray-200 text-gray-700 hover:bg-gray-50 text-sm font-medium transition"
          >
            Sair Agora
          </button>
          <button
            onClick={() => {
              if (typeof window !== 'undefined') {
                localStorage.setItem(STORAGE_KEY, String(Date.now()))
              }
              setShowWarning(false)
            }}
            className="flex-1 py-2.5 px-4 rounded-xl text-white text-sm font-semibold flex items-center justify-center gap-2 transition shadow-md"
            style={{ background: '#00A884' }}
          >
            <RefreshCw size={16} />
            Continuar Conectado
          </button>
        </div>
      </div>
    </div>
  )
}
