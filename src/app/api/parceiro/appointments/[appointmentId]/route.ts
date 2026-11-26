import { NextResponse } from 'next/server'
import {
  isValidResourceId,
  partnerErrorResponse,
  partnerSandboxFetch,
  requirePartnerSandboxSession,
} from '@/lib/partner-gateway'

export async function PATCH(
  request: Request,
  context: { params: Promise<{ appointmentId: string }> },
) {
  try {
    const session = await requirePartnerSandboxSession(request)
    const { appointmentId } = await context.params
    if (!isValidResourceId(appointmentId)) {
      return NextResponse.json(
        { detail: 'Identificador de agendamento inválido.' },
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
      `/api/internal/partner-sandbox/appointments/${appointmentId}`,
      { method: 'PATCH', body: JSON.stringify(body) },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
