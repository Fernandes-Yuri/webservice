import { NextResponse } from 'next/server'
import {
  isValidResourceId,
  partnerErrorResponse,
  partnerFetch,
  requirePartnerSession,
} from '@/lib/partner-gateway'

export async function POST(
  request: Request,
  context: { params: Promise<{ docId: string }> },
) {
  try {
    const session = await requirePartnerSession(request)
    const { docId } = await context.params
    if (!isValidResourceId(docId)) {
      return NextResponse.json(
        { detail: 'Identificador de documento inválido.' },
        { status: 422, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const body = await request.json().catch(() => ({}))
    const data = await partnerFetch(
      session,
      `/api/internal/partner-web/documents/${docId}/ack`,
      { method: 'POST', body: JSON.stringify(body) },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
