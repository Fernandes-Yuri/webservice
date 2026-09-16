'use client'

import { useAuth } from '@/lib/auth'
import { useState } from 'react'
import { MessageSquareHeart, Shield } from 'lucide-react'
import FeedbackManager from '@/components/FeedbackManager'

export default function DashboardPage() {
  const { user } = useAuth()
  const [activeTab] = useState<'feedback'>('feedback')

  void user // usado indiretamente via auth

  return (
    <div className="space-y-4 lg:space-y-6">
      {/* Barra de navegação de abas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-3">
        <div className="flex items-center gap-2 flex-wrap">
          <button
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
        </div>

        <div className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border"
          style={{ background: '#e6faf5', borderColor: '#b2f0e0', color: '#005c46' }}>
          <Shield size={14} style={{ color: '#00A884' }} className="flex-shrink-0" />
          <span className="font-medium">Acesso Seguro · PostgreSQL</span>
        </div>
      </div>

      <FeedbackManager />
    </div>
  )
}
