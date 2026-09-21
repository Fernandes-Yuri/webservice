'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { LogOut, MessageSquareHeart, type LucideIcon } from 'lucide-react'
import { useAuth } from '@/lib/auth'

export default function DashboardNav({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user } = useAuth()

  const handleSignOut = async () => {
    if (typeof window !== 'undefined') {
      sessionStorage.clear()
      // AUD-WS07 (resíduo): o timestamp de atividade fica no localStorage
      // (InactivityTracker) e sobrevivia ao logout — uma sessão nova herdava
      // a "última atividade" de um operador que já saiu. Limpa junto.
      try {
        localStorage.removeItem('braga_last_activity')
      } catch {
        // sem localStorage disponível
      }
      // AUD-WS07: sessionStorage é POR ABA — o logout só invalidava a aba atual.
      // As demais mantinham a sessão órfã (válida por 24h no servidor). Agora
      // avisamos todas as abas via BroadcastChannel (fallback: storage event).
      try {
        const bc = new BroadcastChannel('braga_admin_session')
        bc.postMessage({ type: 'signout' })
        bc.close()
      } catch {
        // Sem suporte a BroadcastChannel: o storage event abaixo cobre.
      }
      // localStorage dispara 'storage' nas OUTRAS abas.
      try {
        localStorage.setItem('braga_admin_signout', String(Date.now()))
      } catch {
        // sem localStorage disponível
      }
    }
    router.push('/sign-in')
  }

  const navItems: Array<{ href: string; label: string; icon: LucideIcon }> = [
    { href: '/dashboard', label: 'Feedbacks & Sugestões', icon: MessageSquareHeart },
  ]

  const isActive = (href: string) => pathname === href || pathname.startsWith(href)

  return (
    <aside className="w-64 flex flex-col min-h-screen text-white"
      style={{ background: 'linear-gradient(180deg, #00A884 0%, #007a60 100%)' }}>

      {/* Logo */}
      <div className="flex items-center gap-3 px-5 py-6 border-b border-white/10">
        <div className="flex items-center justify-center w-10 h-10 rounded-2xl bg-white/15 flex-shrink-0">
          {/* Ícone ECG inline SVG */}
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2"
            strokeLinecap="round" strokeLinejoin="round">
            <polyline points="2,12 6,12 8.5,5 11.5,19 14,8 16,14 18,12 22,12" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-base font-bold text-white leading-tight">BragaSaúde</h1>
          <p className="text-[10px] text-white/60 leading-tight">Painel Administrativo</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-5 space-y-1">
        <p className="px-3 mb-3 text-[10px] font-semibold uppercase tracking-widest text-white/40">Menu</p>
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href} href={href} onClick={onClose}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
              isActive(href)
                ? 'bg-white/20 text-white shadow-sm'
                : 'text-white/70 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}
      </nav>

      {/* User Footer */}
      <div className="px-3 pb-5 border-t border-white/10 pt-4 space-y-1">
        {user?.email && (
          <div className="px-3 py-2 mb-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                {user.email[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-medium text-white truncate">{user.email}</p>
                <p className="text-[10px] text-white/50">Super Admin</p>
              </div>
            </div>
          </div>
        )}
        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-white/70 hover:bg-white/10 hover:text-white transition-all"
        >
          <LogOut size={18} />
          Sair da Conta
        </button>
      </div>
    </aside>
  )
}