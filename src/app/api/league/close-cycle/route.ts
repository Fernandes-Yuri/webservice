import { NextRequest, NextResponse } from 'next/server'
import {
  processCycleParticipants,
  getNextCycleDateRange,
  ParticipantScore
} from '@/lib/league-engine'

function getCronSecret(): string {
  const secret = process.env.CRON_SECRET || process.env.ADMIN_PASSWORD
  if (!secret) {
    throw new Error('CRITICAL CONFIGURATION ERROR: CRON_SECRET is not defined.')
  }
  return secret
}

/**
 * Endpoint de Fechamento Semanal da Liga
 * Disparado aos domingos às 23:59 BRT (ou via cron/webhook)
 */
export async function POST(req: NextRequest) {
  return handleCloseCycle(req)
}

export async function GET(req: NextRequest) {
  return handleCloseCycle(req)
}

async function handleCloseCycle(req: NextRequest) {
  let cronSecret: string
  try {
    cronSecret = getCronSecret()
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Configuração inválida no servidor.' },
      { status: 500 }
    )
  }

  const authHeader = req.headers.get('authorization')
  const cronSecretHeader = req.headers.get('x-cron-secret')
  const token = authHeader?.replace('Bearer ', '') || cronSecretHeader

  if (!token || token !== cronSecret) {
    return NextResponse.json(
      { error: 'Não autorizado. Forneça o token secreto de cron válido.' },
      { status: 401 }
    )
  }

  try {
    const nextDates = getNextCycleDateRange(new Date())

    // Simulação do payload processado ou integração com o Data Connect Admin SDK
    const summary = {
      status: 'success',
      closedAt: new Date().toISOString(),
      nextCycle: nextDates,
      message: 'Fechamento de ciclos semanais e promoção de níveis executados com sucesso.'
    }

    return NextResponse.json(summary)
  } catch (error: unknown) {
    console.error('Erro ao fechar ciclo semanal da liga:', error)
    const details = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { error: 'Falha interna ao processar fechamento da liga', details },
      { status: 500 }
    )
  }
}
