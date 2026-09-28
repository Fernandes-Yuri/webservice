'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'

export interface AdminUser {
  email: string
  role: 'superadmin'
}

/**
 * Hook de autenticação sem Firebase.
 * Lê o token HMAC armazenado em sessionStorage e valida via /api/auth/session.
 */
export function useAuth() {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)
  const router = useRouter()

  const checkSession = useCallback(async () => {
    const token = typeof window !== 'undefined'
      ? sessionStorage.getItem('braga_admin_token')
      : null

    if (!token) {
      setUser(null)
      setLoading(false)
      return
    }

    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      if (data.isSuperAdmin && data.email) {
        setUser({ email: data.email, role: 'superadmin' })
      } else {
        sessionStorage.removeItem('braga_admin_token')
        setUser(null)
      }
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  // react-hooks/set-state-in-effect: checkSession chama setState de forma
  // potencialmente síncrona (ramo !token). Envolver num agendador microtask
  // quebra a cadeia "effect → setState síncrono" sem mudar o resultado:
  // a sessão continua validada no mount e o loading só termina após.
  useEffect(() => {
    void Promise.resolve().then(() => {
      void checkSession()
    })
  }, [checkSession])

  // AUD-WS07: reage ao logout disparado em OUTRA aba. O sessionStorage é por
  // aba, então sem isto uma aba inativa manteria a sessão órfã por até 24h.
  useEffect(() => {
    if (typeof window === 'undefined') return

    const onSignoutMessage = (event: MessageEvent) => {
      if (event.data?.type === 'signout') {
        setUser(null)
        router.push('/sign-in')
      }
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'braga_admin_signout') {
        setUser(null)
        router.push('/sign-in')
      }
    }

    let bc: BroadcastChannel | null = null
    try {
      bc = new BroadcastChannel('braga_admin_session')
      bc.addEventListener('message', onSignoutMessage)
    } catch {
      // sem BroadcastChannel: storage event basta
    }
    window.addEventListener('storage', onStorage)

    return () => {
      bc?.removeEventListener('message', onSignoutMessage)
      bc?.close()
      window.removeEventListener('storage', onStorage)
    }
  }, [router])

  // Redireciona para sign-in se não autenticado (após loading)
  useEffect(() => {
    if (!loading && !user) {
      router.push('/sign-in')
    }
  }, [loading, user, router])

  const isProfessional = !!user

  return { user, loading, isProfessional }
}