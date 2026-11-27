import { NextResponse } from 'next/server'
import {
  partnerErrorResponse,
  partnerFetch,
  requirePartnerSession,
} from '@/lib/partner-gateway'

export async function GET(request: Request) {
  try {
    const session = await requirePartnerSession(request)
    const url = new URL(request.url)
    const query = url.searchParams.toString()
    const data = await partnerFetch(
      session,
      `/api/internal/partner-web/participants${query ? `?${query}` : ''}`,
      { method: 'GET' },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
