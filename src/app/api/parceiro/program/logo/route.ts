import { NextResponse } from 'next/server'
import {
  partnerErrorResponse,
  partnerFetchRaw,
  requirePartnerSession,
} from '@/lib/partner-gateway'

const ALLOWED_IMAGE_CONTENT_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
])

export async function GET(request: Request) {
  try {
    const session = await requirePartnerSession(request)
    const raw = await partnerFetchRaw(
      session,
      '/api/internal/partner-web/program/logo',
    )

    const contentType = raw.headers['content-type'] || ''
    const mainType = contentType.split(';')[0].trim().toLowerCase()
    if (!ALLOWED_IMAGE_CONTENT_TYPES.has(mainType)) {
      return NextResponse.json(
        { detail: 'Tipo de mídia da logo não suportado.' },
        { status: 415, headers: { 'Cache-Control': 'no-store' } },
      )
    }

    // Buffer não é BodyInit tipado; constrói um Uint8Array (BodyInit).
    const body = new Uint8Array(
      raw.body.buffer,
      raw.body.byteOffset,
      raw.body.byteLength,
    )

    return new NextResponse(body as unknown as BodyInit, {
      status: raw.status,
      headers: {
        'Content-Type': mainType,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, max-age=3600, no-store',
      },
    })
  } catch (err) {
    return partnerErrorResponse(err)
  }
}
