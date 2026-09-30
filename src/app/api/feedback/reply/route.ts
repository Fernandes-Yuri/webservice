import { replyFeedback } from '@/lib/gateway'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { getErrorMessage } from '@/lib/api-utils'

/**
 * POST /api/feedback/reply — Resposta da equipe pelo portal (D-WS1).
 *
 * D-WS01 (28/09/2026): esta resposta antes vivia como `replyRoute` exportada
 * solta em ../route.ts. O Next.js App Router só registra como rota as
 * exportações nomeadas como métodos HTTP (GET/POST/PATCH/DELETE) — uma função
 * de nome arbitrário é ignorada, e a rota simplesmente não existia. Agora é um
 * POST real neste arquivo, no caminho /api/feedback/reply.
 *
 * O gateway escreve em feedback_replies, a mesma tabela que o app lê.
 */
export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get('authorization')
    const adminSession = await verifyAdminSessionToken(authHeader)
    if (!adminSession.valid) {
      return Response.json({ success: false, message: 'Acesso não autorizado.' }, { status: 401 })
    }
    const body = await request.json().catch(() => null)
    if (!body || !body.id || !body.body) {
      return Response.json({ success: false, message: 'ID e corpo são obrigatórios.' }, { status: 400 })
    }
    const res = await replyFeedback(body.id, String(body.body), body.author)
    return Response.json({ success: true, id: res.id, createdAt: res.createdAt })
  } catch (error: unknown) {
    const msg = getErrorMessage(error)
    const m = /Gateway (\d{3})/.exec(msg)
    const code = m ? parseInt(m[1], 10) : 502
    return Response.json({ success: false, message: msg.slice(0, 180) }, { status: code })
  }
}
