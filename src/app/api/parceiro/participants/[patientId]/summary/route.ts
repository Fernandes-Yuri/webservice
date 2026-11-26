import { NextResponse } from 'next/server'
import {
  isValidResourceId,
  partnerErrorResponse,
  partnerSandboxFetch,
  requirePartnerSandboxSession,
} from '@/lib/partner-gateway'

export async function GET(
  request: Request,
  context: { params: Promise<{ patientId: string }> },
) {
  try {
    const session = await requirePartnerSandboxSession(request)
    const { patientId } = await context.params
    if (!isValidResourceId(patientId)) {
      return NextResponse.json(
        { detail: 'Identificador de participante inválido.' },
        { status: 422, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const url = new URL(request.url)
    const query = url.searchParams.toString()
    const data = await partnerSandboxFetch(
      session.email,
      `/api/internal/partner-sandbox/participants/${patientId}/summary${query ? `?${query}` : ''}`,
      { method: 'GET' },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
