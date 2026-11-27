import { NextResponse } from 'next/server'
import {
  partnerErrorResponse,
  partnerFetch,
  requirePartnerSession,
} from '@/lib/partner-gateway'

export async function GET(request: Request) {
  try {
    const session = await requirePartnerSession(request)
    const data = await partnerFetch(
      session,
      '/api/internal/partner-web/calls/active',
      { method: 'GET' },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
