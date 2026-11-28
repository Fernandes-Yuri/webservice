'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Save, Sparkles, Palette, MessageSquare, Calendar, CheckCircle2, AlertCircle } from 'lucide-react'
import { partnerApiFetch } from '@/lib/partner-client'
import { usePartnerBrand } from '@/components/PartnerBrandProvider'
import PartnerStoragePanel from '@/components/PartnerStoragePanel'

/** Cor neutra usada enquanto a clínica não escolheu uma cor válida. */
const NEUTRAL_PRIMARY = '#475569'

interface ExperienceConfig {
  schemaVersion?: number
  templateKey?: string
  welcomeHeadline: string
  welcomeMessage: string
  enabledMetrics: string[]
  features: {
    assistantChatEnabled: boolean
    directPartnerChatEnabled: boolean
    aiReceptionistEnabled: boolean
    familyLinkEnabled: boolean
    partnerRemindersEnabled: boolean
    appointmentsEnabled: boolean
    preConsultationPdfEnabled: boolean
    videoCallsEnabled?: boolean
  }
  directChatPolicy: {
    serviceHoursLabel: string
    responseSlaLabel: string
    allowOffHoursQueue: boolean
  }
  aiReceptionistPolicy: {
    personaName: string
    activationMode: string
    greetingMessage: string
    partnerFaqKnowledge: string
    autoEscalateToHumanOnUnknown: boolean
  }
  appointmentsPolicy: {
    allowedModalities: string[]
    bookingMode: string
    availabilitiesSummary: string
    externalBookingUrl?: string | null
  }
}

interface PartnerProgram {
  id: string
  companyName: string
  programName: string
  cnpj?: string | null
  primaryColor: string
  logoUrl?: string | null
  assistantName?: string | null
  templateKey?: string | null
  experienceConfig?: ExperienceConfig | null
}

const DEFAULT_EXPERIENCE: ExperienceConfig = {
  welcomeHeadline: 'Bem-vindo ao programa',
  welcomeMessage: 'Acompanhe sua rotina e converse com a equipe.',
  enabledMetrics: ['steps', 'hydration', 'medications', 'authorized_records'],
  features: {
    assistantChatEnabled: true,
    directPartnerChatEnabled: true,
    aiReceptionistEnabled: true,
    familyLinkEnabled: true,
    partnerRemindersEnabled: true,
    appointmentsEnabled: true,
    preConsultationPdfEnabled: true,
    videoCallsEnabled: true,
  },
  directChatPolicy: {
    serviceHoursLabel: 'Seg a Sex, 08h às 18h',
    responseSlaLabel: 'Resposta em até 1 dia útil',
    allowOffHoursQueue: true,
  },
  aiReceptionistPolicy: {
    personaName: 'Recepção Virtual',
    activationMode: 'ALWAYS_FIRST',
    greetingMessage: 'Olá! Como posso ajudar hoje?',
    partnerFaqKnowledge: '',
    autoEscalateToHumanOnUnknown: true,
  },
  appointmentsPolicy: {
    allowedModalities: ['IN_PERSON', 'REMOTE'],
    bookingMode: 'REQUEST_CONFIRMATION',
    availabilitiesSummary: 'Segunda a sexta, 08h às 18h',
    externalBookingUrl: null,
  },
}

export default function PartnerStudioPage() {
  const router = useRouter()
  const brand = usePartnerBrand()
  const [program, setProgram] = useState<PartnerProgram | null>(null)
  const [primaryColor, setPrimaryColor] = useState(NEUTRAL_PRIMARY)
  const [logoUrl, setLogoUrl] = useState('')
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string | null>(null)
  const [assistantName, setAssistantName] = useState('')
  const [programName, setProgramName] = useState('')
  const [experience, setExperience] = useState<ExperienceConfig>(DEFAULT_EXPERIENCE)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  // Preview em tempo real: cada alteração de identidade já reflete na
  // sidebar, nos botões e no título da aba — sem esperar o salvamento.
  // `savedRef` evita que o reset de desmontagem apague uma marca recém-salva.
  const brandRef = useRef(brand)
  const savedRef = useRef(false)
  useEffect(() => {
    brandRef.current = brand
  })
  useEffect(() => {
    return () => {
      // Saiu do Estúdio sem salvar: volta para a marca persistida no servidor.
      if (!savedRef.current) brandRef.current?.resetBrand()
    }
  }, [])

  const applyProgramName = (value: string) => {
    savedRef.current = false
    setProgramName(value)
    brand?.setBrand({ programName: value })
  }

  const applyPrimaryColor = (value: string) => {
    const next = value.toUpperCase()
    savedRef.current = false
    setPrimaryColor(next)
    // Só propaga hex completo: valores parciais digitados não podem piscar
    // a paleta neutra no portal inteiro.
    if (/^#[0-9A-F]{6}$/.test(next)) brand?.setBrand({ primaryColor: next })
  }

  const applyLogoUrl = (value: string) => {
    savedRef.current = false
    setLogoUrl(value)
    const trimmed = value.trim()
    // A logo salva já é servida por um blob de mesma origem; a URL digitada é
    // apenas prévia e cai nas iniciais caso ainda não esteja publicada.
    brand?.setBrand({ logoSrc: trimmed ? logoPreviewUrl || trimmed : '' })
  }

  useEffect(() => {
    let active = true
    partnerApiFetch<{ program: PartnerProgram | null }>('/api/parceiro/program')
      .then((res) => {
        if (!active || !res.program) return
        setProgram(res.program)
        setPrimaryColor(res.program.primaryColor || '#475569')
        setLogoUrl(res.program.logoUrl || '')
        setAssistantName(res.program.assistantName || '')
        setProgramName(res.program.programName || '')
        if (res.program.experienceConfig) {
          setExperience({
            ...DEFAULT_EXPERIENCE,
            ...res.program.experienceConfig,
            features: {
              ...DEFAULT_EXPERIENCE.features,
              ...(res.program.experienceConfig.features || {}),
            },
            directChatPolicy: {
              ...DEFAULT_EXPERIENCE.directChatPolicy,
              ...(res.program.experienceConfig.directChatPolicy || {}),
            },
            aiReceptionistPolicy: {
              ...DEFAULT_EXPERIENCE.aiReceptionistPolicy,
              ...(res.program.experienceConfig.aiReceptionistPolicy || {}),
            },
            appointmentsPolicy: {
              ...DEFAULT_EXPERIENCE.appointmentsPolicy,
              ...(res.program.experienceConfig.appointmentsPolicy || {}),
            },
          })
        }
      })
      .catch((err) => {
        if (active) {
          setFeedback({
            type: 'err',
            text: err instanceof Error ? err.message : 'Erro ao carregar estúdio.',
          })
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  // Carrega a logo customizada através do proxy do parceiro (mesma origem,
  // sessão do parceiro) para evitar 401/ERR_BLOCKED_BY_ORB na URL direta
  // do storage do gateway.
  useEffect(() => {
    let active = true
    let objectUrl: string | null = null
    if (logoUrl) {
      {
        fetch('/api/parceiro/program/logo', { credentials: 'same-origin' })
          .then(async (res) => {
            if (!active || !res.ok) return
            const blob = await res.blob()
            objectUrl = URL.createObjectURL(blob)
            if (active) setLogoPreviewUrl(objectUrl)
          })
          .catch(() => {
            // Falha silenciosa: mantém o fallback de iniciais da prévia.
          })
      }
    } else {
      // setState fora do corpo síncrono do effect (evita cascata de renders)
      void Promise.resolve().then(() => {
        if (active) setLogoPreviewUrl(null)
      })
    }
    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [logoUrl])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!program) return
    setSaving(true)
    setFeedback(null)
    try {
      await partnerApiFetch('/api/parceiro/program', {
        method: 'PUT',
        body: JSON.stringify({
          companyName: program.companyName,
          programName: programName.trim() || program.programName,
          cnpj: program.cnpj || null,
          primaryColor: primaryColor.trim(),
          logoUrl: logoUrl.trim() || null,
          assistantName: assistantName.trim() || null,
          templateKey: program.templateKey || 'CLINICA_GERAL',
        }),
      })

      await partnerApiFetch('/api/parceiro/program/experience', {
        method: 'PUT',
        body: JSON.stringify({
          templateKey: program.templateKey || 'CLINICA_GERAL',
          applyTemplateDefaults: false,
          experienceConfig: experience,
        }),
      })

      // Marca salva: fixa o preview no estado persistido e revalida o layout
      // do servidor (a cor/nome salvos voltam como `initial` do provider).
      const persistedName = programName.trim() || program.programName
      const persistedColor = /^#[0-9A-F]{6}$/.test(primaryColor.trim())
        ? primaryColor.trim()
        : NEUTRAL_PRIMARY
      savedRef.current = true
      brand?.setBrand({
        programName: persistedName,
        primaryColor: persistedColor,
        logoSrc: logoPreviewUrl || logoUrl.trim() || '',
      })
      router.refresh()

      setFeedback({ type: 'ok', text: 'Identidade e experiência white-label salvas com sucesso.' })
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao salvar alterações.',
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Carregando Estúdio White-Label...
      </div>
    )
  }

  return (
    <div className="max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Estúdio White-Label</h1>
        <p className="text-sm text-slate-500">
          Configure marca, assistente virtual, políticas da recepção IA e prévia do app da clínica.
        </p>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.type === 'ok' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <form onSubmit={handleSave} className="xl:col-span-2 space-y-6">
          {/* Identidade Visual */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold">
              <Palette size={18} className="text-[var(--partner-primary)]" />
              <h2>Identidade Visual & Assistente</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nome do Programa
                </label>
                <input
                  type="text"
                  value={programName}
                  onChange={(e) => applyProgramName(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Cor Primária (#RRGGBB)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={/^#[0-9A-Fa-f]{6}$/.test(primaryColor) ? primaryColor : NEUTRAL_PRIMARY}
                    onChange={(e) => applyPrimaryColor(e.target.value)}
                    className="h-10 w-12 rounded-lg border border-slate-200 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => applyPrimaryColor(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-[var(--partner-primary)] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Nome do Assistente (assistantName)
                </label>
                <input
                  type="text"
                  value={assistantName}
                  onChange={(e) => setAssistantName(e.target.value)}
                  placeholder="Ex.: Assistente Horizonte"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  URL do Logo (HTTPS)
                </label>
                <input
                  type="url"
                  value={logoUrl}
                  onChange={(e) => applyLogoUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Título de Boas-Vindas (welcomeHeadline)
              </label>
              <input
                type="text"
                value={experience.welcomeHeadline}
                onChange={(e) =>
                  setExperience({ ...experience, welcomeHeadline: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Mensagem de Boas-Vindas (welcomeMessage)
              </label>
              <textarea
                rows={2}
                value={experience.welcomeMessage}
                onChange={(e) =>
                  setExperience({ ...experience, welcomeMessage: e.target.value })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
              />
            </div>
          </section>

          {/* Recursos do Programa */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold">
              <Palette size={18} className="text-[var(--partner-primary)]" />
              <h2>Recursos do Programa (experienceConfig.features)</h2>
              <p className="text-xs text-slate-500 ml-2">
                Habilite/desabilite módulos do programa da clínica. Salvos em
                experienceConfig.features.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  key: 'directPartnerChatEnabled',
                  label: 'Chat direto com o parceiro',
                  hint: 'Permite que pacientes conversem com a clínica.',
                },
                {
                  key: 'videoCallsEnabled',
                  label: 'Videochamadas',
                  hint: 'Teleconsultas remotas pela agenda.',
                },
                {
                  key: 'aiReceptionistEnabled',
                  label: 'Recepção Virtual IA',
                  hint: 'Atendimento automático por IA.',
                },
                {
                  key: 'appointmentsEnabled',
                  label: 'Agendamentos',
                  hint: 'Solicitação e confirmação de horários.',
                },
                {
                  key: 'partnerRemindersEnabled',
                  label: 'Lembretes ao parceiro',
                  hint: 'Notificações de rotina para pacientes.',
                },
                {
                  key: 'preConsultationPdfEnabled',
                  label: 'Pré-consulta em PDF',
                  hint: 'Disponibiliza ficha prévia de consulta.',
                },
              ].map(({ key, label, hint }) => (
                <div
                  key={key}
                  className="rounded-xl border border-slate-200 bg-white p-3 flex items-center gap-3"
                >
                  <input
                    type="checkbox"
                    checked={!!experience.features[key as keyof ExperienceConfig['features']]}
                    onChange={(e) =>
                      setExperience({
                        ...experience,
                        features: {
                          ...experience.features,
                          [key]: e.target.checked,
                        },
                      })
                    }
                    className="rounded w-5 h-5 accent-[var(--partner-primary)] bg-slate-100 border-slate-200 focus:ring-[var(--partner-primary-ring)]"
                  />
                  <div>
                    <label className="text-xs font-semibold text-slate-900 leading-none">
                      {label}
                    </label>
                    <p className="text-[10px] text-slate-500 leading-none">{hint}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Recepção Virtual IA */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold">
              <Sparkles size={18} className="text-[var(--partner-primary)]" />
              <h2>Recepção Virtual IA (aiReceptionistPolicy)</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Persona da Recepção
                </label>
                <input
                  type="text"
                  value={experience.aiReceptionistPolicy.personaName}
                  onChange={(e) =>
                    setExperience({
                      ...experience,
                      aiReceptionistPolicy: {
                        ...experience.aiReceptionistPolicy,
                        personaName: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Modo de Ativação
                </label>
                <select
                  value={experience.aiReceptionistPolicy.activationMode}
                  onChange={(e) =>
                    setExperience({
                      ...experience,
                      aiReceptionistPolicy: {
                        ...experience.aiReceptionistPolicy,
                        activationMode: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
                >
                  <option value="ALWAYS_FIRST">Sempre primeiro (ALWAYS_FIRST)</option>
                  <option value="OFF_HOURS_ONLY">Apenas fora do horário (OFF_HOURS_ONLY)</option>
                  <option value="DISABLED">Desativado (DISABLED)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Saudação Inicial
              </label>
              <input
                type="text"
                value={experience.aiReceptionistPolicy.greetingMessage}
                onChange={(e) =>
                  setExperience({
                    ...experience,
                    aiReceptionistPolicy: {
                      ...experience.aiReceptionistPolicy,
                      greetingMessage: e.target.value,
                    },
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Base de Conhecimento / FAQ da Clínica
              </label>
              <textarea
                rows={4}
                value={experience.aiReceptionistPolicy.partnerFaqKnowledge}
                onChange={(e) =>
                  setExperience({
                    ...experience,
                    aiReceptionistPolicy: {
                      ...experience.aiReceptionistPolicy,
                      partnerFaqKnowledge: e.target.value,
                    },
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
              />
            </div>
          </section>

          {/* Políticas de Chat & Agenda */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-slate-900 font-bold">
              <MessageSquare size={18} className="text-[var(--partner-primary)]" />
              <h2>Atendimento & Agenda</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Horário de Atendimento (directChatPolicy)
                </label>
                <input
                  type="text"
                  value={experience.directChatPolicy.serviceHoursLabel}
                  onChange={(e) =>
                    setExperience({
                      ...experience,
                      directChatPolicy: {
                        ...experience.directChatPolicy,
                        serviceHoursLabel: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  SLA de Resposta
                </label>
                <input
                  type="text"
                  value={experience.directChatPolicy.responseSlaLabel}
                  onChange={(e) =>
                    setExperience({
                      ...experience,
                      directChatPolicy: {
                        ...experience.directChatPolicy,
                        responseSlaLabel: e.target.value,
                      },
                    })
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Resumo de Disponibilidade (appointmentsPolicy)
              </label>
              <input
                type="text"
                value={experience.appointmentsPolicy.availabilitiesSummary}
                onChange={(e) =>
                  setExperience({
                    ...experience,
                    appointmentsPolicy: {
                      ...experience.appointmentsPolicy,
                      availabilitiesSummary: e.target.value,
                    },
                  })
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-[var(--partner-primary)] focus:outline-none"
              />
            </div>
          </section>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--partner-primary)] px-5 py-2.5 text-sm font-semibold text-[var(--partner-primary-fg)] shadow-sm hover:bg-[var(--partner-primary-hover)] disabled:opacity-60 transition"
          >
            <Save size={16} />
            {saving ? 'Salvando...' : 'Salvar Estúdio White-Label'}
          </button>
        </form>

        {/* Prévia ao vivo (sem tela de login) */}
        <aside className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sticky top-20">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Prévia no App (Sem Login)
          </p>
          <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
            <div
              className="p-5 text-[var(--partner-primary-fg)]"
              style={{ backgroundColor: 'var(--partner-primary)' }}
            >
              <div className="flex items-center gap-3">
                {logoPreviewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoPreviewUrl}
                    alt="Logo do programa"
                    className="h-10 w-10 rounded-xl bg-white/90 object-contain p-1"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20 font-bold">
                    {(programName || 'H')[0]?.toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs text-[var(--partner-primary-fg)] opacity-80 truncate">{program?.companyName}</p>
                  <p className="font-bold text-sm truncate">{programName}</p>
                </div>
              </div>
              <h3 className="mt-4 text-base font-bold leading-snug">
                {experience.welcomeHeadline}
              </h3>
              <p className="mt-1 text-xs text-[var(--partner-primary-fg)] opacity-90 leading-relaxed">
                {experience.welcomeMessage}
              </p>
            </div>

            <div className="p-4 space-y-3 text-xs">
              <div className="rounded-xl bg-white border border-slate-200 p-3">
                <p className="font-semibold text-slate-800">
                  {assistantName || experience.aiReceptionistPolicy.personaName || 'Recepção Virtual'}
                </p>
                <p className="mt-1 text-slate-600">
                  “{experience.aiReceptionistPolicy.greetingMessage}”
                </p>
              </div>
              <div className="rounded-xl bg-white border border-slate-200 p-3 flex items-center gap-2 text-slate-600">
                <Calendar size={14} className="text-[var(--partner-primary)] flex-shrink-0" />
                <span>{experience.appointmentsPolicy.availabilitiesSummary}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Armazenamento próprio por clínica (BYOS): Google Drive + cofre ZK. */}
      <PartnerStoragePanel />
    </div>
  )
}
