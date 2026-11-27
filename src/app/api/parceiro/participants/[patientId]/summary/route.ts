import { NextResponse } from 'next/server'
import {
  isValidResourceId,
  partnerErrorResponse,
  partnerFetch,
  requirePartnerSession,
} from '@/lib/partner-gateway'

export async function GET(
  request: Request,
  context: { params: Promise<{ patientId: string }> },
) {
  try {
    const session = await requirePartnerSession(request)
    const { patientId } = await context.params
    if (!isValidResourceId(patientId)) {
      return NextResponse.json(
        { detail: 'Identificador de participante inválido.' },
        { status: 422, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const url = new URL(request.url)
    const query = url.searchParams.toString()
    const data = await partnerFetch(
      session,
      `/api/internal/partner-web/participants/${patientId}/summary${query ? `?${query}` : ''}`,
      { method: 'GET' },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
