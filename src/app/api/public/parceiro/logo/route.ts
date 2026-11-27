import { fetchPublicPartner, readPublicPartnerSlug } from '@/lib/public-partner'

const IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp'])

function unavailable(status: number) {
  return new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function GET(request: Request) {
  const slug = readPublicPartnerSlug(request.headers)
  if (!slug) return unavailable(404)

  try {
    const response = await fetchPublicPartner(slug, '/logo')
    if (response.status === 404) return unavailable(404)
    if (response.status !== 200 || !response.body) return unavailable(502)

    const contentType = response.headers.get('Content-Type')
    if (!contentType || !IMAGE_TYPES.has(contentType.split(';')[0].trim().toLowerCase())) {
      return unavailable(502)
    }

    return new Response(response.body, {
      headers: {
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': response.headers.get('Cache-Control') ?? 'no-store',
      },
    })
  } catch {
    return unavailable(502)
  }
}
