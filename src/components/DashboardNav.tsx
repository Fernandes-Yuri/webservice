'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { BarChart3, Building2, Users, ShieldAlert, Newspaper, Flag, LogOut, FlaskConical, type LucideIcon } from 'lucide-react'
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
    { href: '/dashboard', label: 'Visão geral', icon: BarChart3 },
    { href: '/dashboard/limites', label: 'Clínicas & Limites', icon: Building2 },
    { href: '/dashboard/editorial', label: 'Notícias e artigos', icon: Newspaper },
    { href: '/dashboard/moderacao', label: 'Usuários · Moderação por ID', icon: Users },
    { href: '/admin/moderacao-mural', label: 'Mural · Denúncias', icon: Flag },
    { href: '/dashboard/atividade', label: 'Segurança · Atividade suspeita', icon: ShieldAlert },
  ]

  const isActive = (href: string) => pathname === href

  return (
    <aside className="flex min-h-screen w-64 flex-col border-r border-slate-200 bg-white text-slate-900">

      {/* Logo */}
      <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-6">
        <div className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-[#00A884] shadow-[0_8px_20px_rgba(0,168,132,0.2)]">
          {/* Ícone ECG inline SVG */}
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2"
            strokeLinecap="round" strokeLinejoin="round">
            <polyline points="2,12 6,12 8.5,5 11.5,19 14,8 16,14 18,12 22,12" />
          </svg>
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-base font-bold leading-tight text-slate-950">BragaSaúde</h1>
          <p className="text-[11px] leading-tight text-slate-500">Central de operações</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 space-y-1 px-3 py-5">
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">Navegação</p>
        {navItems.map(({ href, label, icon: Icon }) => (
          <Link
            key={href} href={href} onClick={onClose}
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
              isActive(href)
                ? 'bg-emerald-50 text-emerald-800 shadow-[inset_3px_0_0_#00A884]'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Icon size={18} />
            {label}
          </Link>
        ))}

        <div className="pt-4 mt-4 border-t border-slate-100">
          <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-600">
            Homologação
          </p>
          <Link
            href="/parceiro"
            onClick={onClose}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-amber-800 bg-amber-50/70 hover:bg-amber-100/80 transition-all"
          >
            <FlaskConical size={18} />
            Portal Parceiro (Teste)
          </Link>
        </div>
      </nav>

      {/* User Footer */}
      <div className="space-y-1 border-t border-slate-100 px-3 pb-5 pt-4">
        {user?.email && (
          <div className="px-3 py-2 mb-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                {user.email[0].toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-800">{user.email}</p>
                <p className="text-[10px] text-slate-400">Administrador</p>
              </div>
            </div>
          </div>
        )}
        <button
          onClick={handleSignOut}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-slate-500 transition-all hover:bg-red-50 hover:text-red-700"
        >
          <LogOut size={18} />
          Sair da conta
        </button>
      </div>
    </aside>
  )
}
