import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { importIngredientMetadata } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'

const MAX_BODY_BYTES = 1024 * 1024

/**
 * Repassa a importação em lote de metadados para o gateway, preservando o
 * formato enviado pelo painel (CSV UTF-8 ou lista JSON). O limite de 1 MiB
 * é o mesmo do gateway, barrado aqui para não consumir banda à toa.
 */
export async function POST(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) {
    return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  }

  const contentType = (request.headers.get('content-type') || 'text/csv').split(';')[0]
  const body = await request.text().catch(() => '')
  if (!body.trim()) {
    return NextResponse.json({ success: false, message: 'Envie o conteúdo a importar.' }, { status: 400 })
  }
  if (Buffer.byteLength(body, 'utf8') > MAX_BODY_BYTES) {
    return NextResponse.json({ success: false, message: 'Importação limitada a 1 MiB.' }, { status: 413 })
  }

  try {
    const result = await importIngredientMetadata(body, contentType)
    return NextResponse.json({ success: true, ...result })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
