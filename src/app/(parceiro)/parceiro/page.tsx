'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Building2,
  Users,
  Palette,
  Calendar,
  Copy,
  Check,
  Bot,
  AlertCircle,
} from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'

interface PartnerProgram {
  id: string
  companyName: string
  programName: string
  primaryColor: string
  assistantName?: string | null
  approvalStatus: string
  inviteCode?: string | null
  invitePaused?: boolean
  aiPaused?: boolean
  seatLimit: number
  activeParticipants: number
  templateKey?: string | null
}

export default function PartnerOverviewPage() {
  const [program, setProgram] = useState<PartnerProgram | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let active = true
    partnerApiFetch<{ program: PartnerProgram | null }>('/api/parceiro/program')
      .then((res) => {
        if (active) setProgram(res.program)
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Erro ao carregar programa.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const copyCode = async () => {
    const code = program?.inviteCode || 'TEST-B2B1'
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard indisponível
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Carregando visão geral do programa sandbox...
      </div>
    )
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 flex items-start gap-3 text-sm text-red-800">
        <AlertCircle size={18} className="mt-0.5 flex-shrink-0" />
        <div>
          <p className="font-semibold">Não foi possível carregar o programa TEST-B2B1</p>
          <p className="mt-1 text-red-700">{error}</p>
        </div>
      </div>
    )
  }

  if (!program) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        Nenhum programa ativo encontrado para a conta sandbox <code className="font-mono">TEST-B2B1</code>.
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800 mb-2">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: program.primaryColor || '#00695C' }}
            />
            {program.approvalStatus}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{program.programName}</h1>
          <p className="text-sm text-slate-500">{program.companyName}</p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-sm">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Código de Convite
            </p>
            <p className="font-mono text-base font-bold text-slate-900">
              {program.inviteCode || 'TEST-B2B1'}
            </p>
          </div>
          <button
            onClick={copyCode}
            className="ml-2 inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition"
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Participantes Ativos</span>
            <Users size={16} className="text-teal-700" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {program.activeParticipants} <span className="text-sm font-normal text-slate-400">/ {program.seatLimit}</span>
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Template Ativo</span>
            <Building2 size={16} className="text-teal-700" />
          </div>
          <p className="mt-2 text-lg font-bold text-slate-900">
            {program.templateKey || 'CLINICA_GERAL'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Assistente Virtual</span>
            <Bot size={16} className="text-teal-700" />
          </div>
          <p className="mt-2 text-lg font-bold text-slate-900 truncate">
            {program.assistantName || 'Braga IA'}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {program.aiPaused ? 'IA Pausada' : 'IA Ativa'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold uppercase">
            <span>Cor Primária</span>
            <Palette size={16} className="text-teal-700" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className="h-6 w-6 rounded-lg border border-slate-200"
              style={{ backgroundColor: program.primaryColor || '#00695C' }}
            />
            <span className="font-mono text-sm font-bold text-slate-900">
              {program.primaryColor || '#00695C'}
            </span>
          </div>
        </div>
      </div>

      {/* Atalhos rápidos */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          href="/parceiro/estudio"
          className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-teal-600/50 hover:shadow-sm transition"
        >
          <Palette size={22} className="text-teal-700 mb-3" />
          <h2 className="font-bold text-slate-900 group-hover:text-teal-800">
            Estúdio White-Label
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Personalize cor, logo, nome do assistente, boas-vindas e políticas da recepção IA.
          </p>
        </Link>

        <Link
          href="/parceiro/participantes"
          className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-teal-600/50 hover:shadow-sm transition"
        >
          <Users size={22} className="text-teal-700 mb-3" />
          <h2 className="font-bold text-slate-900 group-hover:text-teal-800">
            Participantes & Chat Direto
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Acompanhe pacientes vinculados, resumo autorizado, chat direto e handoff humano/IA.
          </p>
        </Link>

        <Link
          href="/parceiro/agenda"
          className="group rounded-2xl border border-slate-200 bg-white p-5 hover:border-teal-600/50 hover:shadow-sm transition"
        >
          <Calendar size={22} className="text-teal-700 mb-3" />
          <h2 className="font-bold text-slate-900 group-hover:text-teal-800">
            Agenda & Teleconsultas
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Confirme, remarque ou conclua solicitações de agendamento dos participantes.
          </p>
        </Link>
      </div>
    </div>
  )
}
