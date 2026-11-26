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
      '/api/internal/partner-sandbox/program',
      { method: 'GET' },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requirePartnerSandboxSession(request)
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { detail: 'Corpo JSON inválido.' },
        { status: 422, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const data = await partnerSandboxFetch(
      session.email,
      '/api/internal/partner-sandbox/program',
      { method: 'PUT', body: JSON.stringify(body) },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
