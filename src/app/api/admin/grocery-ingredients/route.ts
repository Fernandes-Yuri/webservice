import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { createGroceryIngredient } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'

/** Cria um ingrediente da lista de compras; nome e unidade são obrigatórios. */
export async function POST(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) {
    return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ success: false, message: 'Corpo JSON inválido.' }, { status: 422 })
  }

  try {
    const item = await createGroceryIngredient(body)
    return NextResponse.json({ success: true, item: item.item })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
