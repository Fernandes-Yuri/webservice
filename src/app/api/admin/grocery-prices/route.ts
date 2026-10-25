import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { listGroceryPrices, setGroceryPriceManual } from '@/lib/gateway'
import type { GrocerySalePack, GrocerySaleUnit } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'

const SALE_UNITS: readonly GrocerySaleUnit[] = ['kg', 'g', 'L', 'ml', 'un', 'dz']

function unauthorized() {
  return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
}

/**
 * Valida a embalagem comercial vinda do painel. Os três campos andam juntos
 * ou ausentes; a coerência de dimensão (g com kg, ml com L, dz com un) é
 * conferida pelo gateway, que tem a unidade canônica do ingrediente.
 */
function parseSalePack(body: unknown): GrocerySalePack | null | 'invalid' {
  const source = (body ?? {}) as Record<string, unknown>
  const raw = {
    sale_price: source.sale_price,
    sale_size: source.sale_size,
    sale_unit: source.sale_unit,
  }
  const present = Object.values(raw).filter((value) => value !== undefined && value !== null)
  if (present.length === 0) return null
  if (present.length !== 3) return 'invalid'

  const { sale_price: price, sale_size: size, sale_unit: unit } = raw
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || price > 99999999.99) return 'invalid'
  if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) return 'invalid'
  if (typeof unit !== 'string' || !SALE_UNITS.includes(unit as GrocerySaleUnit)) return 'invalid'
  return { sale_price: price, sale_size: size, sale_unit: unit as GrocerySaleUnit }
}

export async function GET(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()

  try {
    const { searchParams } = new URL(request.url)
    const includeInactive = searchParams.get('include_inactive') === 'true'
    const res = await listGroceryPrices(includeInactive)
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

  const sale = parseSalePack(body)
  if (sale === 'invalid') {
    return NextResponse.json(
      { success: false, message: 'Preço, tamanho e unidade da embalagem andam juntos.' },
      { status: 400 }
    )
  }

  try {
    await setGroceryPriceManual(slug, price, sale)
    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
