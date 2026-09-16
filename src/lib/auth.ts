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

  useEffect(() => {
    checkSession()
  }, [checkSession])

  // Redireciona para sign-in se não autenticado (após loading)
  useEffect(() => {
    if (!loading && !user) {
      router.push('/sign-in')
    }
  }, [loading, user, router])

  const isProfessional = !!user

  return { user, loading, isProfessional }
}