import { NextResponse } from 'next/server'
import {
  partnerErrorResponse,
  partnerFetch,
  requirePartnerSession,
} from '@/lib/partner-gateway'

export async function GET(request: Request) {
  try {
    const session = await requirePartnerSession(request)
    const url = new URL(request.url)
    const query = url.searchParams.toString()
    const data = await partnerFetch(
      session,
      `/api/internal/partner-web/appointments${query ? `?${query}` : ''}`,
      { method: 'GET' },
    )
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}

export async function POST(request: Request) {
  try {
    const session = await requirePartnerSession(request)
    const body = await request.json().catch(() => null)
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { detail: 'Corpo JSON inválido.' },
        { status: 422, headers: { 'Cache-Control': 'no-store' } },
      )
    }
    const data = await partnerFetch(
      session,
      '/api/internal/partner-web/appointments',
      { method: 'POST', body: JSON.stringify(body) },
    )
    return NextResponse.json(data, {
      status: 201,
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
