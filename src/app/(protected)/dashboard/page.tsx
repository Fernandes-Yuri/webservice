'use client'

import { useAuth } from '@/lib/auth'
import { useState, useEffect } from 'react'
import { MessageSquareHeart, ShieldCheck, BarChart3, KeyRound, ShoppingBag, AlertTriangle } from 'lucide-react'
import FeedbackManager from '@/components/FeedbackManager'
import MetricsPanel from '@/components/MetricsPanel'
import SecurityPanel from '@/components/SecurityPanel'
import GroceryRetailManager from '@/components/GroceryRetailManager'
import { BlockedIpsPanel } from '@/components/ModerationPanel'

export default function DashboardPage() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<'feedback' | 'metrics' | 'security' | 'grocery'>('metrics')
  const [missingCount, setMissingCount] = useState<number | null>(null)

  void user // usado indiretamente via auth

  useEffect(() => {
    async function checkMissing() {
      try {
        const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
        const res = await fetch('/api/admin/grocery-prices/missing', {
          headers: {
            Authorization: token ? `Bearer ${token}` : '',
          },
        })
        if (res.ok) {
          const data = await res.json()
          if (typeof data.total === 'number') {
            setMissingCount(data.total)
          }
        }
      } catch {
        // silencioso
      }
    }
    checkMissing()
  }, [])

  return (
    <div className="mx-auto w-full max-w-[1680px] space-y-5 lg:space-y-6">
      <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-end">
        <div>
          <p className="text-sm font-semibold text-[#007A60]">Central de operações</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-950 lg:text-3xl">Visão geral</h1>
          <p className="mt-1 text-sm text-slate-500">Acompanhe o produto, organize retornos e gerencie os controles de acesso.</p>
        </div>
        <div className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
          <ShieldCheck size={15} />
          Conexão protegida pelo Gateway API
        </div>
      </header>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm">
        <div className="grid grid-cols-1 gap-1 sm:grid-cols-4">
          <button
            onClick={() => setActiveTab('feedback')}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'feedback'
                ? 'bg-emerald-50 text-emerald-800 shadow-[inset_0_0_0_1px_#ccece4]'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <MessageSquareHeart size={18} />
            Voz do usuário
          </button>
          <button
            onClick={() => setActiveTab('metrics')}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'metrics'
                ? 'bg-emerald-50 text-emerald-800 shadow-[inset_0_0_0_1px_#ccece4]'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <BarChart3 size={18} />
            Indicadores
          </button>
          <button
            onClick={() => setActiveTab('grocery')}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'grocery'
                ? 'bg-emerald-50 text-emerald-800 shadow-[inset_0_0_0_1px_#ccece4]'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <ShoppingBag size={18} />
            <span>Lista de compras</span>
            {typeof missingCount === 'number' && missingCount > 0 && (
              <span className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700">
                <AlertTriangle size={11} />
                {missingCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === 'security'
                ? 'bg-emerald-50 text-emerald-800 shadow-[inset_0_0_0_1px_#ccece4]'
                : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <KeyRound size={18} />
            Segurança
          </button>
        </div>
      </div>

      {activeTab === 'feedback' ? (
        <FeedbackManager />
      ) : activeTab === 'metrics' ? (
        <MetricsPanel />
      ) : activeTab === 'grocery' ? (
        <GroceryRetailManager />
      ) : (
        <div className="space-y-5"><BlockedIpsPanel /><SecurityPanel /></div>
      )}
    </div>
  )
}
