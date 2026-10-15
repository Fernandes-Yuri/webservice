import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { groceryEditorialGateway } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'
import type { EditorialAction } from '@/lib/grocery-editorial'

export async function groceryEditorialRoute(request: Request, action: EditorialAction, editionId?: string) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  if (['get', 'save', 'preview', 'history', 'publish', 'release'].includes(action) && (!editionId || !/^[a-zA-Z0-9_-]{1,100}$/.test(editionId))) {
    return NextResponse.json({ success: false, message: 'Edição inválida.' }, { status: 422 })
  }
  let body: unknown
  if (['create', 'save', 'publish', 'release'].includes(action)) {
    const raw = await request.text()
    if (Buffer.byteLength(raw, 'utf8') > 128 * 1024) return NextResponse.json({ success: false, message: 'Requisição limitada a 128 KiB.' }, { status: 413 })
    try { body = JSON.parse(raw) } catch { body = null }
    if (!body || typeof body !== 'object' || Array.isArray(body)) return NextResponse.json({ success: false, message: 'Corpo JSON inválido.' }, { status: 422 })
    if (action === 'publish' || action === 'release') {
      const data = body as Record<string, unknown>
      if (!Object.prototype.hasOwnProperty.call(data, 'expected_publication_id') ||
        (data.expected_publication_id !== null && typeof data.expected_publication_id !== 'string')) {
        return NextResponse.json({ success: false, message: 'Atualize o histórico de publicação.' }, { status: 422 })
      }
      if (action === 'publish' && (!Number.isInteger(data.expected_revision) || Number(data.expected_revision) < 1 ||
        typeof data.review_digest !== 'string' || data.review_digest.length !== 64 ||
        typeof data.request_id !== 'string' || !Array.isArray(data.pack_ids) || !data.pack_ids.length)) {
        return NextResponse.json({ success: false, message: 'Gere uma prévia e selecione os packs para publicar.' }, { status: 422 })
      }
      if (action === 'release' && (!['withdraw', 'restore'].includes(String(data.action)) || typeof data.publication_id !== 'string')) {
        return NextResponse.json({ success: false, message: 'Operação de publicação inválida.' }, { status: 422 })
      }
    }
    if (action === 'save') {
      const data = body as Record<string, unknown>
      if (!Number.isInteger(data.expected_revision) || Number(data.expected_revision) < 1 ||
        !['metadata', 'quote', 'remove_quote', 'pack', 'remove_pack'].includes(String(data.operation)) ||
        !data.payload || typeof data.payload !== 'object' || Array.isArray(data.payload)) {
        return NextResponse.json({ success: false, message: 'Revisão ou operação editorial inválida.' }, { status: 422 })
      }
    }
  }
  try {
    const data = await groceryEditorialGateway(action, editionId, body)
    return NextResponse.json({ success: true, data }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error: unknown) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
