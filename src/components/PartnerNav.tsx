'use client'

import { Suspense } from 'react'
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
  FlaskConical,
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
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          onClick={onClose}
          className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all ${
            isActive(href)
              ? 'bg-teal-50 text-teal-900 shadow-[inset_3px_0_0_#00695C]'
              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          }`}
        >
          <Icon size={18} />
          {label}
        </Link>
      ))}
    </>
  )
}

export default function PartnerNav({ onClose }: { onClose?: () => void }) {
  const router = useRouter()
  return (
    <aside className="flex min-h-screen w-64 flex-col border-r border-slate-200 bg-white text-slate-900">
      <div className="border-b border-slate-100 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-2xl bg-[#00695C] text-white shadow-sm">
            <FlaskConical size={20} />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold leading-tight text-slate-950">
              Portal do Parceiro
            </h1>
            <p className="text-[11px] leading-tight text-emerald-700 font-medium">
              Acesso protegido por 2FA
            </p>
          </div>
        </div>
        <div className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1.5 text-[11px] text-amber-900">
          Sua clínica
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-5">
        <p className="mb-3 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
          Clínica White-Label
        </p>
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
