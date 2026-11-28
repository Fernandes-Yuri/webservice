import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { readPartnerSession } from '@/lib/partnerAuth'
import { partnerFetch } from '@/lib/partner-gateway'
import PartnerNav from '@/components/PartnerNav'
import PartnerBrandProvider from '@/components/PartnerBrandProvider'
import PartnerVideoCallProvider from '@/components/PartnerVideoCallProvider'

type ProgramBrand = {
  programName: string
  primaryColor?: string | null
  logoUrl?: string | null
  portalSlug?: string | null
}

/** Nome exibido na aba quando a marca do programa não pôde ser resolvida. */
const FALLBACK_TITLE = 'Portal do Parceiro'

async function loadProgramBrand(): Promise<ProgramBrand | null> {
  try {
    const session = await readPartnerSession(
      new Request('https://portal.invalid', { headers: await headers() }),
    )
    if (!session) return null
    const data = await partnerFetch<{ program: ProgramBrand | null }>(
      session,
      '/api/internal/partner-web/program',
      { method: 'GET', cache: 'no-store' },
    ).catch(() => null)
    return data?.program ?? null
  } catch {
    return null
  }
}

/**
 * O título das rotas /parceiro/* é o nome da clínica — nunca o nome genérico
 * da plataforma. O provider também atualiza `document.title` no cliente para
 * refletir o preview do Estúdio White-Label em tempo real.
 */
export async function generateMetadata(): Promise<Metadata> {
  const program = await loadProgramBrand()
  const name = program?.programName?.trim()
  return { title: name ? `${name} — Portal do Parceiro` : FALLBACK_TITLE }
}

export default async function PartnerLayout({ children }: { children: React.ReactNode }) {
  const session = await readPartnerSession(new Request('https://portal.invalid', { headers: await headers() }))
  if (!session) redirect('/entrar')
  if (!session.mfaVerified) redirect('/ativar-2fa')

  const program = await loadProgramBrand()
  const logoSrc = program?.logoUrl
    ? `/api/parceiro/program/logo?v=${crypto.randomUUID()}`
    : undefined
  // Identidade persistida: quando muda no servidor (ex.: após salvar no
  // Estúdio), o provider remonta e descarta qualquer preview local.
  const brandKey = [
    program?.programName || '',
    program?.primaryColor || '',
    program?.logoUrl ? 'logo' : 'sem-logo',
    program?.portalSlug || session.portalSlug,
  ].join('|')

  return (
    <PartnerBrandProvider
      key={brandKey}
      initial={{
        programName: program?.programName || 'Portal do Parceiro',
        primaryColor: program?.primaryColor || null,
        logoSrc,
        portalSlug: program?.portalSlug || session.portalSlug,
      }}
    >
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
    </PartnerBrandProvider>
  )
}
