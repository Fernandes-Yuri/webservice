import { partnerSlug } from '@/lib/partnerAuth'

export const PUBLIC_PARTNER_LOGO_PATH = '/api/public/parceiro/logo'

export function readPublicPartnerSlug(headers: Headers) {
  const slug = headers.get('x-partner-slug')
  return slug && slug === partnerSlug(headers.get('host')) ? slug : null
}

export function fetchPublicPartner(slug: string, resource: '' | '/logo' = '') {
  const baseUrl = process.env.GATEWAY_BASE_URL || 'https://api.bragasaude.online'
  return fetch(`${baseUrl.replace(/\/$/, '')}/api/public/b2b/portal-tenant/${encodeURIComponent(slug)}${resource}`, {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  })
}
