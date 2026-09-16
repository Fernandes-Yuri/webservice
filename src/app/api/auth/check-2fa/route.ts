import { NextResponse } from 'next/server'

/**
 * Endpoint legado mantido para compatibilidade sem revelar existência de contas.
 * Retorna resposta opaca constante para neutralizar oráculo de enumeração.
 */
export async function POST() {
  return NextResponse.json({ require2FA: false })
}

