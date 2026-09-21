'use client'

import { useAuth } from '@/lib/auth'
import { useState } from 'react'
import { MessageSquareHeart, Shield, BarChart3, KeyRound } from 'lucide-react'
import FeedbackManager from '@/components/FeedbackManager'
import MetricsPanel from '@/components/MetricsPanel'
import SecurityPanel from '@/components/SecurityPanel'

export default function DashboardPage() {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState<'feedback' | 'metrics' | 'security'>('feedback')

  void user // usado indiretamente via auth

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Barra de navegação de abas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setActiveTab('feedback')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              activeTab === 'feedback'
                ? 'text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
            style={activeTab === 'feedback' ? { background: '#00A884' } : {}}
          >
            <MessageSquareHeart size={18} />
            Sugestões &amp; Reclamações
          </button>
          <button
            onClick={() => setActiveTab('metrics')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              activeTab === 'metrics'
                ? 'text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
            style={activeTab === 'metrics' ? { background: '#00A884' } : {}}
          >
            <BarChart3 size={18} />
            Métricas
          </button>
          <button
            onClick={() => setActiveTab('security')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition ${
              activeTab === 'security'
                ? 'text-white shadow-sm'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
            style={activeTab === 'security' ? { background: '#00A884' } : {}}
          >
            <KeyRound size={18} />
            Segurança
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border"
          style={{ background: '#e6faf5', borderColor: '#b2f0e0', color: '#005c46' }}>
          <Shield size={14} style={{ color: '#00A884' }} className="flex-shrink-0" />
          <span className="font-medium">Acesso Seguro · Gateway API</span>
        </div>
      </div>

      {activeTab === 'feedback' ? (
        <FeedbackManager />
      ) : activeTab === 'metrics' ? (
        <MetricsPanel />
      ) : (
        <SecurityPanel />
      )}
    </div>
  )
}
