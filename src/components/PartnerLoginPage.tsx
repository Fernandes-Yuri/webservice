import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { fetchPublicPartner, PUBLIC_PARTNER_LOGO_PATH, readPublicPartnerSlug } from '@/lib/public-partner'
import { readPartnerSession } from '@/lib/partnerAuth'
import PartnerLogin from '@/components/PartnerLogin'

export default async function PartnerLoginPage({ activation = false }: { activation?: boolean }) {
  const requestHeaders = await headers()
  const slug = readPublicPartnerSlug(requestHeaders)
  if (!slug) notFound()

  const response = await fetchPublicPartner(slug).catch(() => null)
  if (response?.status === 404) notFound()
  const brand = response?.ok ? await response.json().catch(() => null) : null
  if (!brand) return <p>Portal temporariamente indisponível. Tente novamente.</p>
  const host = requestHeaders.get('host') || `${slug}.bragasaude.online`
  const session = await readPartnerSession(new Request(`https://${host}/`, { headers: requestHeaders }))
  const initialStep = session && !session.mfaVerified && session.mfaStatus === 'CHALLENGE'
    ? 'challenge'
    : activation ? 'activate' : 'password'

  return <PartnerLogin
    initialStep={initialStep}
    programName={brand.programName}
    primaryColor={brand.primaryColor}
    logoSrc={brand.hasLogo ? PUBLIC_PARTNER_LOGO_PATH : undefined}
  />
}
