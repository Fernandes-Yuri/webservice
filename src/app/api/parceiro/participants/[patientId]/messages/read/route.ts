import { NextResponse } from 'next/server'
import {
  isValidResourceId,
  partnerErrorResponse,
  partnerSandboxFetch,
  requirePartnerSandboxSession,
} from '@/lib/partner-gateway'

export async function POST(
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
    const data = await partnerSandboxFetch(
      session.email,
      `/api/internal/partner-sandbox/participants/${patientId}/messages/read`,
      { method: 'POST' },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
