'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Menu, ArrowLeft, FlaskConical } from 'lucide-react'
import { useAuth } from '@/lib/auth'
import PartnerNav from '@/components/PartnerNav'

export default function PartnerLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, loading } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  if (loading || !user) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[#00695C] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-slate-500">
            {loading ? 'Carregando Portal do Parceiro...' : 'Verificando acesso...'}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-[#F5F8F7]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div
        className={`fixed inset-y-0 left-0 z-30 w-64 transform transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 lg:z-auto ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <PartnerNav onClose={() => setSidebarOpen(false)} />
      </div>

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-amber-200/80 bg-amber-50/95 px-4 py-2.5 backdrop-blur">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="grid h-10 w-10 place-items-center rounded-xl text-slate-700 transition hover:bg-amber-100 lg:hidden"
              aria-label="Abrir menu do parceiro"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center gap-2 text-xs text-amber-950 truncate">
              <FlaskConical size={15} className="text-amber-700 flex-shrink-0" />
              <span className="font-semibold">Modo Teste</span>
              <span className="hidden sm:inline text-amber-800">
                · testeb2b@teste.com / TEST-B2B1
              </span>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition flex-shrink-0"
          >
            <ArrowLeft size={14} />
            Voltar ao Admin
          </Link>
        </header>

        <main className="flex-1 overflow-y-auto p-4 sm:p-5 lg:p-7 xl:p-8">
          {children}
        </main>
      </div>
    </div>
  )
}
