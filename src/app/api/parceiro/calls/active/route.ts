import { NextResponse } from 'next/server'
import {
  partnerErrorResponse,
  partnerSandboxFetch,
  requirePartnerSandboxSession,
} from '@/lib/partner-gateway'

export async function GET(request: Request) {
  try {
    const session = await requirePartnerSandboxSession(request)
    const data = await partnerSandboxFetch(
      session.email,
      '/api/internal/partner-sandbox/calls/active',
      { method: 'GET' },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
