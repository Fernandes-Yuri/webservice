'use client'

import { useAuth } from '@/lib/auth'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2 } from 'lucide-react'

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

  // AUD-WS(B): antes retornava null — TELA BRANCA enquanto a sessao era
  // checada (piscava em branco em toda visita direta a /). Agora mostra um
  // loader; o redirect ocorre assim que `loading` resolve.
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAFCFB]">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 text-[#00A884] animate-spin" />
        <span className="text-sm text-[#64748B] font-medium">Carregando…</span>
      </div>
    </div>
  )
}