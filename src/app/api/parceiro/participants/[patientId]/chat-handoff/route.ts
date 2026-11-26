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
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { detail: 'Corpo JSON inválido.' },
        { status: 422, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const data = await partnerSandboxFetch(
      session.email,
      `/api/internal/partner-sandbox/participants/${patientId}/chat-handoff`,
      { method: 'POST', body: JSON.stringify(body) },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
