'use client'

import { useAuth } from '@/lib/auth'
import DashboardNav from '@/components/DashboardNav'
import InactivityTracker from '@/components/InactivityTracker'
import { useState } from 'react'
import { Menu } from 'lucide-react'

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, loading } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[#00A884] border-t-transparent rounded-full animate-spin mx-auto mb-3 animate-pulse-ecg" />
          <p className="text-sm text-gray-500">Carregando painel...</p>
        </div>
      </div>
    )
  }

  // AUD-WS06: antes o gate era SÓ um router.push — o hook dispara o redirect,
  // mas entre o loading=false e a navegação completar o layout RENDERIZAVA a
  // sidebar, o e-mail do operador e o conteúdo do dashboard para um visitante
  // sem sessão. Agora nada é desenhado enquanto não há usuário confirmado.
  if (!user) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[#00A884] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Verificando acesso...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-[#F5F8F7]">
      {/* Suspenso durante a homologação. Reativar com NEXT_PUBLIC_ADMIN_IDLE_LOGOUT=true. */}
      {process.env.NEXT_PUBLIC_ADMIN_IDLE_LOGOUT === 'true' && <InactivityTracker />}

      {/* Overlay backdrop (mobile only) */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar — fixed overlay on mobile, static on desktop */}
      <div className={`
        fixed inset-y-0 left-0 z-30 w-64 transform transition-transform duration-300 ease-in-out
        lg:static lg:translate-x-0 lg:z-auto
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <DashboardNav onClose={() => setSidebarOpen(false)} />
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Mobile top bar with hamburger */}
        <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="grid h-11 w-11 place-items-center rounded-xl text-slate-600 transition hover:bg-slate-100"
            aria-label="Abrir menu"
          >
            <Menu size={22} />
          </button>
          <div>
            <span className="block text-sm font-bold text-slate-900">BragaSaúde</span>
            <span className="block text-[11px] text-slate-500">Central de operações</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-5 lg:p-7 xl:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
