/**
 * Tradução de erro do gateway para as rotas administrativas de alimentos.
 *
 * O gateway devolve { "detail": "..." } com status 4xx/5xx; o cliente em
 * src/lib/gateway.ts embute esse corpo na mensagem. Aqui separamos o status
 * real (para o painel reagir) da mensagem amigável (para o operador).
 */
export interface GatewayFailure {
  status: number
  message: string
}

export function gatewayFailure(error: unknown): GatewayFailure {
  const raw = error instanceof Error ? error.message : String(error)
  const status = /Gateway (\d{3})/.exec(raw)
  const detail = /"detail":"((?:[^"\\]|\\.)*)"/.exec(raw)
  const message = detail
    ? JSON.parse(`"${detail[1]}"`)
    : raw.slice(0, 180)
  return { status: status ? parseInt(status[1], 10) : 502, message }
}
