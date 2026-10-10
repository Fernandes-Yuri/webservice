import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { listGroceryPrices, setGroceryPriceManual } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'

function unauthorized() {
  return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
}

export async function GET(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()

  try {
    const res = await listGroceryPrices()
    return NextResponse.json({ success: true, data: res.items, total: res.total })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}

export async function PUT(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()

  const body = await request.json().catch(() => null)
  const slug = typeof body?.slug === 'string' ? body.slug.trim() : ''
  const price = body?.price

  if (!slug || slug.length > 120 || typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || price > 99999999.99 || Math.abs(price * 100 - Math.round(price * 100)) > 0.000001) {
    return NextResponse.json(
      { success: false, message: 'Ingrediente e preço válido são obrigatórios.' },
      { status: 400 }
    )
  }

  try {
    await setGroceryPriceManual(slug, price)
    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
