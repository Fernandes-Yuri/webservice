import type { Metadata } from 'next'
import { headers } from 'next/headers'
import PartnerLoginPage from '@/components/PartnerLoginPage'
import { fetchPublicPartner, readPublicPartnerSlug } from '@/lib/public-partner'

/** Título neutro quando o tenant não pôde ser resolvido. */
const FALLBACK_TITLE = 'Portal do Parceiro'

/**
 * Título da aba com a marca real da clínica (white-label também na aba do
 * navegador). Nunca lança: qualquer falha de resolução/404 cai no título
 * neutro, para não derrubar a ativação de 2FA do parceiro.
 */
export async function generateMetadata(): Promise<Metadata> {
  try {
    const slug = readPublicPartnerSlug(await headers())
    if (!slug) return { title: FALLBACK_TITLE }

    const response = await fetchPublicPartner(slug)
    if (!response.ok) return { title: FALLBACK_TITLE }

    const brand: { programName?: unknown } | null = await response.json().catch(() => null)
    const name = typeof brand?.programName === 'string' ? brand.programName.trim() : ''
    return { title: name ? `${name} — Portal do Parceiro` : FALLBACK_TITLE }
  } catch {
    return { title: FALLBACK_TITLE }
  }
}

export default function ActivatePage() {
  return <PartnerLoginPage activation />
}
