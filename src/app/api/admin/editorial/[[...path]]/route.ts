import { NextResponse } from 'next/server'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { moderationFetch, ModerationError } from '@/lib/gateway'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'

async function handle(request: Request, context: { params: Promise<{ path?: string[] }> }) {
  try {
    const user = await verifyAdminSessionToken(request.headers.get('authorization'))
    if (!user.valid || !user.email) return NextResponse.json({ message: 'Entre novamente para continuar.' }, { status: 401 })
    if (!checkRateLimit(`editorial:${user.email}:${getClientIp(request)}`, 90, 60000).allowed)
      return NextResponse.json({ message: 'Aguarde antes de tentar novamente.' }, { status: 429 })
    const path = (await context.params).path?.join('/') || ''
    if (!/^(session|members|articles(?:\/[0-9a-f-]{36}(?:\/media)?)?)$/.test(path))
      return NextResponse.json({ message: 'Recurso não encontrado.' }, { status: 404 })
    const raw = request.method === 'GET' ? undefined : await request.text()
    if (raw && Buffer.byteLength(raw) > 2900000) return NextResponse.json({ message: 'Conteúdo muito grande.' }, { status: 413 })
    const data = await moderationFetch(user.email, '/api/admin/editorial/' + path, { method: request.method, body: raw })
    return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    const status = error instanceof ModerationError ? error.status : 503
    const message = error instanceof ModerationError ? error.message : 'Não foi possível acessar o editorial agora.'
    return NextResponse.json({ message }, { status, headers: { 'Cache-Control': 'no-store' } })
  }
}
export const GET = handle
export const PUT = handle
export const POST = handle
