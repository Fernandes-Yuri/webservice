import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { listGroceryPrices, setGroceryPriceManual } from '@/lib/gateway'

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
    const msg = error instanceof Error ? error.message : String(error)
    const m = /Gateway (\d{3})/.exec(msg)
    const code = m ? parseInt(m[1], 10) : 502
    return NextResponse.json(
      { success: false, message: msg.slice(0, 180) },
      { status: code }
    )
  }
}

export async function PUT(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()

  try {
    const body = await request.json().catch(() => null)
    const foodName = typeof body?.food_name === 'string' ? body.food_name.trim() : ''
    const price = body?.price

    if (!foodName || foodName.length > 200 || typeof price !== 'number' || !Number.isFinite(price) || price <= 0 || price > 99999999.99 || Math.abs(price * 100 - Math.round(price * 100)) > 0.000001) {
      return NextResponse.json(
        { success: false, message: 'Alimento e preço válido são obrigatórios.' },
        { status: 400 }
      )
    }

    const res = await setGroceryPriceManual(foodName, price)
    return NextResponse.json({ success: true, data: res })
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : String(error)
    const m = /Gateway (\d{3})/.exec(msg)
    const code = m ? parseInt(m[1], 10) : 502
    return NextResponse.json(
      { success: false, message: msg.slice(0, 180) },
      { status: code }
    )
  }
}
