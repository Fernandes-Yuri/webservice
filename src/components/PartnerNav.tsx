'use client'

import { Suspense } from 'react'
import PartnerBrandMark from '@/components/PartnerBrandMark'
import { usePartnerBrand } from '@/components/PartnerBrandProvider'
import Link from 'next/link'
import { usePathname, useSearchParams, useRouter } from 'next/navigation'
import {
  LayoutDashboard,
  Palette,
  Users,
  Calendar,
  Video,
  Bell,
  FileLock2,
  ArrowLeft,
  type LucideIcon,
} from 'lucide-react'

const NAV_ITEMS: Array<{ href: string; label: string; icon: LucideIcon }> = [
  { href: '/parceiro', label: 'Visão Geral', icon: LayoutDashboard },
  { href: '/parceiro/estudio', label: 'Estúdio White-Label', icon: Palette },
  { href: '/parceiro/participantes', label: 'Participantes & Chat', icon: Users },
  { href: '/parceiro/agenda', label: 'Agenda', icon: Calendar },
  { href: '/parceiro/agenda?modality=REMOTE', label: 'Teleconsultas', icon: Video },
  { href: '/parceiro/lembretes', label: 'Lembretes', icon: Bell },
  { href: '/parceiro/documentos', label: 'Documentos E2EE', icon: FileLock2 },
]

function PartnerNavLinks({ onClose }: { onClose?: () => void }) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const modality = searchParams.get('modality')

  const isActive = (href: string) => {
    if (href === '/parceiro') return pathname === '/parceiro'
    if (href === '/parceiro/agenda?modality=REMOTE') {
      return (
        pathname.startsWith('/parceiro/video') ||
        (pathname.startsWith('/parceiro/agenda') && modality === 'REMOTE')
      )
    }
    if (href === '/parceiro/agenda') {
      return pathname.startsWith('/parceiro/agenda') && modality !== 'REMOTE'
    }
    return pathname.startsWith(href)
  }

  return (
    <>
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(href)
        return (
          <Link
            key={href}
            href={href}
            onClick={onClose}
            aria-current={active ? 'page' : undefined}
            // Marca viva via CSS vars: o item ativo acompanha a cor da clínica
            // em tempo real (preview do Estúdio), sem recálculo em JS.
            className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
              active
                ? 'bg-[var(--partner-primary)] text-[var(--partner-primary-fg)] shadow-sm'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
          >
            <Icon size={18} />
            {label}
          </Link>
        )
      })}
    </>
  )
}

export default function PartnerNav({ onClose, programName, primaryColor, logoSrc, portalSlug }: {
  onClose?: () => void
  programName: string
  primaryColor?: string | null
  logoSrc?: string
  portalSlug: string
}) {
  const router = useRouter()
  // A marca viva vem do PartnerBrandProvider (reage ao preview do Estúdio sem
  // F5). As props do layout continuam sendo o fallback para quando a sidebar
  // é renderizada isolada (sem provider).
  const brand = usePartnerBrand()
  const activeProgramName = brand ? brand.brand.programName : programName
  const activePrimaryColor = brand ? brand.brand.primaryColor : primaryColor
  const activeLogoSrc = brand ? brand.brand.logoSrc : logoSrc

  return (
    <aside
      className="flex min-h-screen w-64 flex-col border-r border-slate-200 bg-white text-slate-900"
      style={{ borderTop: '4px solid var(--partner-primary)' }}
    >
      <div className="border-b border-slate-100 px-5 py-5">
        <div className="flex items-center gap-3.5">
          <PartnerBrandMark
            programName={activeProgramName}
            primaryColor={activePrimaryColor}
            logoSrc={activeLogoSrc}
            size="md"
          />
          <div className="min-w-0">
            <h1 className="text-base font-bold leading-snug text-slate-950">
              {activeProgramName}
            </h1>
            <p className="text-[11px] font-medium leading-tight text-emerald-700">
              Acesso protegido por 2FA
            </p>
          </div>
        </div>
        <p className="mt-3 break-words text-xs text-slate-600">{portalSlug}.bragasaude.online</p>
      </div>

      <nav aria-label="Portal do Parceiro" className="flex-1 space-y-1 px-3 py-5">
        <Suspense fallback={null}>
          <PartnerNavLinks onClose={onClose} />
        </Suspense>
      </nav>

      <div className="border-t border-slate-100 px-3 pb-5 pt-4">
        <button
          onClick={async () => { await fetch('/api/parceiro/logout', { method: 'POST' }); sessionStorage.removeItem('braga_partner_e2ee_jwk_v1'); router.replace('/entrar') }}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-600 transition-all hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft size={18} />
          Sair do portal
        </button>
      </div>
    </aside>
  )
}
