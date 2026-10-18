import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { groceryRetailGateway } from '@/lib/gateway'
import { gatewayFailure } from '@/lib/grocery-gateway-error'
import { planTransfer, TRANSFER_BYTES, type TransferKind } from '@/lib/grocery-transfer'
import type { RetailSnapshot } from '@/lib/grocery-retail'

export async function groceryTransferRoute(request: Request) {
  const admin = await verifyAdminSessionToken(request.headers.get('authorization'))
  if (!admin.valid) return NextResponse.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
  const raw = await request.text()
  if (Buffer.byteLength(raw, 'utf8') > TRANSFER_BYTES * 2) return NextResponse.json({ success: false, message: 'Requisição excede o tamanho permitido.' }, { status: 413 })
  let body: { kind: TransferKind; action: 'preview' | 'apply'; csv: string; editionId?: string; digest?: string }
  try { body = JSON.parse(raw) } catch { return NextResponse.json({ success: false, message: 'JSON inválido.' }, { status: 422 }) }
  if (!body || body.kind !== 'catalog' || !['preview','apply'].includes(body.action) || typeof body.csv !== 'string' || Buffer.byteLength(body.csv, 'utf8') > TRANSFER_BYTES) {
    return NextResponse.json({ success: false, message: 'Informe catálogo, ação e CSV de até 1 MiB. Ofertas de edições antigas foram descontinuadas.' }, { status: 422 })
  }
  try {
    const catalog = await groceryRetailGateway('list') as RetailSnapshot
    const edition = null
    const plan = planTransfer(body.kind, body.csv, catalog, edition)
    const digest = createHash('sha256').update(JSON.stringify({ kind: body.kind, csv: body.csv, editionId: body.editionId, plan })).digest('hex')
    if (body.action === 'preview') return NextResponse.json({ success: true, data: { plan, digest } }, { headers: { 'Cache-Control': 'no-store' } })
    if (plan.errors.length) return NextResponse.json({ success: false, message: 'Corrija todas as linhas e gere uma nova prévia antes de importar.' }, { status: 422 })
    if (typeof body.digest !== 'string' || body.digest !== digest) return NextResponse.json({ success: false, message: 'O arquivo ou os dados mudaram desde a prévia. Valide novamente antes de importar.' }, { status: 409 })
    const savedLines: number[] = []
    for (const row of plan.rows.filter(r => r.action !== 'unchanged')) {
      try {
        if (body.kind === 'catalog') {
          const ingredientSlug = row.payload.linked_ingredient_slug
          const shouldSyncName = typeof ingredientSlug === 'string' && (!row.before || row.changes.includes('name') || row.changes.includes('linked_ingredient_slug'))
          const mutation = shouldSyncName
            ? { kind: 'card_with_ingredient', payload: { card: row.payload, ingredient: { slug: ingredientSlug, changes: { name: row.payload.name } } } }
            : { kind: 'card', payload: row.payload }
          await groceryRetailGateway('save', mutation)
        }

        savedLines.push(row.line)
      } catch (error) {
        const failure = gatewayFailure(error)
        return NextResponse.json({ success: true, data: { plan, digest, edition, result: { status: 'partial', savedLines, failedLine: row.line, message: `${failure.message} A linha ${row.line} ficou sem confirmação. Revalide o arquivo para conferir o estado atual e continuar.` } } }, { headers: { 'Cache-Control': 'no-store' } })
      }
    }
    return NextResponse.json({ success: true, data: { plan, digest, edition, result: { status: 'complete', savedLines, message: `${savedLines.length} linha(s) salva(s). ${plan.rows.filter(r => r.action === 'unchanged').length} sem alteração. Referências de preço são registradas no cadastro do produto.` } } }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const failure = gatewayFailure(error)
    return NextResponse.json({ success: false, message: failure.message }, { status: failure.status })
  }
}
