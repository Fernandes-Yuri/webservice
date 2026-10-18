import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { groceryNutritionSuggestions } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'

export async function groceryNutritionRoute(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  const search = new URL(request.url).searchParams
  const q = search.get('q')?.trim() || ''
  const amount = search.get('amount') || ''
  const unit = search.get('unit') || ''
  const grams = search.get('total_grams')
  const value = Number(amount)
  if (q.length < 2 || q.length > 200 || !Number.isFinite(value) || value <= 0 || value > 1000000 ||
    !['g', 'ml', 'un'].includes(unit) || unit === 'un' && !Number.isInteger(value) ||
    grams !== null && (!Number.isFinite(Number(grams)) || Number(grams) <= 0 || Number(grams) > 10000000)) {
    return NextResponse.json({ success: false, message: 'Informe nome, conteúdo e unidade válidos para buscar a composição.' }, { status: 422 })
  }
  try {
    const data = await groceryNutritionSuggestions({ q, amount, unit, ...(grams !== null ? { total_grams: grams } : {}) })
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
