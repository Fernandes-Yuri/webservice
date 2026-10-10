import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { updateGroceryIngredient, deleteGroceryIngredient } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'

type Params = { params: Promise<{ slug: string }> }

/** Edita um ingrediente (nome, unidade, metadados ou ativo/inativo). */
export async function PATCH(request: Request, { params }: Params) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) {
    return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  }

  const { slug } = await params
  if (!slug || slug.length > 120) {
    return NextResponse.json({ success: false, message: 'Ingrediente inválido.' }, { status: 400 })
  }

  const body = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0) {
    return NextResponse.json({ success: false, message: 'Informe ao menos um campo para editar.' }, { status: 422 })
  }

  try {
    const item = await updateGroceryIngredient(slug, body)
    return NextResponse.json({ success: true, item: item.item })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}

/**
 * Exclusão definitiva. O gateway recusa quando há contribuições de usuários
 * (409) e orienta a desativar — decisão de integridade fica no servidor.
 */
export async function DELETE(request: Request, { params }: Params) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) {
    return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  }

  const { slug } = await params
  if (!slug || slug.length > 120) {
    return NextResponse.json({ success: false, message: 'Ingrediente inválido.' }, { status: 400 })
  }

  try {
    const item = await deleteGroceryIngredient(slug)
    return NextResponse.json({ success: true, item: item.item })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
