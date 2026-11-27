import { NextResponse } from 'next/server'
import { PARTNER_COOKIE, CHALLENGE_COOKIE, samePartnerOrigin, setPartnerCookie } from '@/lib/partnerAuth'
export async function POST(request: Request) {
  if (!samePartnerOrigin(request)) return NextResponse.json({ detail: 'Origem inválida.' }, { status: 403 })
  const response = NextResponse.json({ success: true }, { headers: { 'Cache-Control': 'no-store' } })
  for (const name of [PARTNER_COOKIE, CHALLENGE_COOKIE]) setPartnerCookie(response, name, '', 0)
  return response
}
