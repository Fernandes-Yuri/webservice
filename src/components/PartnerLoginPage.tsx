import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { fetchPublicPartner, PUBLIC_PARTNER_LOGO_PATH, readPublicPartnerSlug } from '@/lib/public-partner'
import PartnerLogin from '@/components/PartnerLogin'

export default async function PartnerLoginPage({ activation = false }: { activation?: boolean }) {
  const slug = readPublicPartnerSlug(await headers())
  if (!slug) notFound()

  const response = await fetchPublicPartner(slug).catch(() => null)
  if (response?.status === 404) notFound()
  const brand = response?.ok ? await response.json().catch(() => null) : null
  if (!brand) return <p>Portal temporariamente indisponível. Tente novamente.</p>

  return <PartnerLogin
    activation={activation}
    programName={brand.programName}
    primaryColor={brand.primaryColor}
    logoSrc={brand.hasLogo ? PUBLIC_PARTNER_LOGO_PATH : undefined}
  />
}
