import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { readPartnerSession } from '@/lib/partnerAuth'
import { partnerFetch } from '@/lib/partner-gateway'
import PartnerNav from '@/components/PartnerNav'
import PartnerVideoCallProvider from '@/components/PartnerVideoCallProvider'

type ProgramBrand = {
  programName: string
  primaryColor?: string | null
  logoUrl?: string | null
  portalSlug?: string | null
}

export default async function PartnerLayout({ children }: { children: React.ReactNode }) {
  const session = await readPartnerSession(new Request('https://portal.invalid', { headers: await headers() }))
  if (!session) redirect('/entrar')
  if (!session.mfaVerified) redirect('/ativar-2fa')

  const data = await partnerFetch<{ program: ProgramBrand | null }>(
    session,
    '/api/internal/partner-web/program',
    { method: 'GET', cache: 'no-store' },
  ).catch(() => null)
  const program = data?.program
  const logoSrc = program?.logoUrl
    ? `/api/parceiro/program/logo?v=${crypto.randomUUID()}`
    : undefined

  return (
    <PartnerVideoCallProvider>
      <div className="flex min-h-screen bg-slate-50">
        <PartnerNav
          programName={program?.programName || 'Portal do Parceiro'}
          primaryColor={program?.primaryColor}
          logoSrc={logoSrc}
          portalSlug={program?.portalSlug || session.portalSlug}
        />
        <main className="min-w-0 flex-1 p-4 sm:p-8">{children}</main>
      </div>
    </PartnerVideoCallProvider>
  )
}
