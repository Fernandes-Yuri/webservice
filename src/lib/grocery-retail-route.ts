import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { groceryRetailGateway } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'

export async function groceryRetailRoute(request: Request, action: 'list' | 'save' | 'compare') {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  let body: unknown
  if (action !== 'list') {
    const raw = await request.text()
    if (Buffer.byteLength(raw, 'utf8') > 128 * 1024) {
      return NextResponse.json({ success: false, message: 'Requisição limitada a 128 KiB.' }, { status: 413 })
    }
    try { body = JSON.parse(raw) } catch { body = null }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, message: 'Corpo JSON inválido.' }, { status: 422 })
    }
    const record = body as Record<string, unknown>
    if (action === 'save' && (!['card', 'card_with_ingredient', 'market', 'quote', 'remove_quote'].includes(String(record.kind)) ||
      !record.payload || typeof record.payload !== 'object' || Array.isArray(record.payload))) {
      return NextResponse.json({ success: false, message: 'Operação de catálogo inválida.' }, { status: 422 })
    }
    if (action === 'compare' && !Array.isArray(record.items)) {
      return NextResponse.json({ success: false, message: 'Informe os produtos da cesta.' }, { status: 422 })
    }
  }
  try {
    const data = await groceryRetailGateway(action, body)
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
