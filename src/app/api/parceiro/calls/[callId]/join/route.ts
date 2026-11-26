import { NextResponse } from 'next/server'
import {
  isValidResourceId,
  partnerErrorResponse,
  partnerSandboxFetch,
  requirePartnerSandboxSession,
} from '@/lib/partner-gateway'

export async function POST(
  request: Request,
  context: { params: Promise<{ callId: string }> },
) {
  try {
    const session = await requirePartnerSandboxSession(request)
    const { callId } = await context.params
    if (!isValidResourceId(callId)) {
      return NextResponse.json(
        { detail: 'Identificador de chamada inválido.' },
        { status: 422, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const body = await request.json().catch(() => ({}))
    const data = await partnerSandboxFetch(
      session.email,
      `/api/internal/partner-sandbox/calls/${callId}/join`,
      { method: 'POST', body: JSON.stringify(body) },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
