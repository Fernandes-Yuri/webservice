import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import { partnerSlug } from '@/lib/partnerAuth'
import PartnerLogin from '@/components/PartnerLogin'
export default async function LoginPage() {
  const slug = partnerSlug((await headers()).get('host'))
  if (!slug) notFound()
  const response = await fetch(`${process.env.GATEWAY_BASE_URL || 'https://api.bragasaude.online'}/api/public/b2b/portal-tenant/${slug}`, { cache: 'no-store', signal: AbortSignal.timeout(10000) })
  if (response.status === 404) notFound()
  if (!response.ok) return <p>Portal temporariamente indisponível. Tente novamente.</p>
  const branding = await response.json()
  return <PartnerLogin name={branding.programName} color={branding.primaryColor} />
}
