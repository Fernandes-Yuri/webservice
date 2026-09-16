'use client'

import { useAuth } from '@/lib/auth'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export default function RootPage() {
  const { user, loading, isProfessional } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (loading) return
    
    if (!user) {
      router.push('/sign-in')
    } else if (!isProfessional) {
      router.push('/unauthorized')
    } else {
      router.push('/dashboard')
    }
  }, [loading, user, isProfessional, router])

  // This component will never actually render as we redirect immediately
  return null
}