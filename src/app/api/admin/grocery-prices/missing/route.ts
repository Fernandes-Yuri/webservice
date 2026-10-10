import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { listGroceryMissing } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'

function unauthorized() {
  return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
}

export async function GET(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return unauthorized()

  try {
    const res = await listGroceryMissing()
    return NextResponse.json({ success: true, total: res.total, items: res.items })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
