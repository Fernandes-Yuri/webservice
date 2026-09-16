/**
 * Motor Determinístico de Fechamento de Ligas - Braga Saúde (TypeScript)
 * 
 * Espelha integralmente as regras do GamificationEngine.kt
 * e os princípios de UX Geriátrica de Contexto/09_MANUAL_DE_ESTILO_E_UX_GERIATRICA.md
 */

export const LEAGUE_CONFIG = {
  MIN_LEVEL: 1,
  MIN_PARTICIPANTS_FOR_TIER_MOVEMENT: 5,
  PROMOTION_THRESHOLD_PERCENT: 0.20,
  DEMOTION_THRESHOLD_PERCENT: 0.80
}

export type LeagueOutcome = 'promoted' | 'maintained' | 'demoted'

export interface ParticipantScore {
  userId: string
  membershipId: string
  currentLevel: number
  xpEarned: number
}

export interface ParticipantOutcomeResult {
  userId: string
  membershipId: string
  currentLevel: number
  newLevel: number
  rankAtClose: number
  outcome: LeagueOutcome
  xpEarned: number
}

/**
 * Determina o resultado de um participante no fechamento da liga
 */
export function determineLeagueOutcome(
  currentLevel: number,
  rankAtClose: number,
  totalParticipants: number
): LeagueOutcome {
  if (totalParticipants < LEAGUE_CONFIG.MIN_PARTICIPANTS_FOR_TIER_MOVEMENT || rankAtClose < 1) {
    return 'maintained'
  }

  const topPercent = rankAtClose / totalParticipants

  if (topPercent <= LEAGUE_CONFIG.PROMOTION_THRESHOLD_PERCENT) {
    return 'promoted'
  }

  if (topPercent >= LEAGUE_CONFIG.DEMOTION_THRESHOLD_PERCENT && currentLevel > LEAGUE_CONFIG.MIN_LEVEL) {
    return 'demoted'
  }

  return 'maintained'
}

/**
 * Calcula o novo nível baseado no resultado
 */
export function calculateNewLevel(currentLevel: number, outcome: LeagueOutcome): number {
  const baseLevel = Math.max(LEAGUE_CONFIG.MIN_LEVEL, currentLevel)
  switch (outcome) {
    case 'promoted':
      return baseLevel + 1
    case 'maintained':
      return baseLevel
    case 'demoted':
      return Math.max(LEAGUE_CONFIG.MIN_LEVEL, baseLevel - 1)
  }
}

/**
 * Processa a classificação e determina os resultados de todos os participantes de um ciclo
 */
export function processCycleParticipants(
  participants: ParticipantScore[]
): ParticipantOutcomeResult[] {
  // Ordena por XP decrescente
  const sorted = [...participants].sort((a, b) => b.xpEarned - a.xpEarned)
  const total = sorted.length

  return sorted.map((p, index) => {
    const rankAtClose = index + 1
    const outcome = determineLeagueOutcome(p.currentLevel, rankAtClose, total)
    const newLevel = calculateNewLevel(p.currentLevel, outcome)

    return {
      userId: p.userId,
      membershipId: p.membershipId,
      currentLevel: p.currentLevel,
      newLevel,
      rankAtClose,
      outcome,
      xpEarned: p.xpEarned
    }
  })
}

/**
 * Retorna as datas de início (segunda-feira) e fim (domingo) para um ciclo semanal
 */
export function getNextCycleDateRange(referenceDate = new Date()): { weekStartDate: string; weekEndDate: string } {
  const d = new Date(referenceDate)
  // Próxima segunda-feira
  const day = d.getDay()
  const diffToNextMonday = ((7 - day) % 7 + 1) % 7 || 7
  const nextMonday = new Date(d)
  nextMonday.setDate(d.getDate() + diffToNextMonday)
  nextMonday.setHours(0, 0, 0, 0)

  const nextSunday = new Date(nextMonday)
  nextSunday.setDate(nextMonday.getDate() + 6)
  nextSunday.setHours(23, 59, 59, 999)

  const toDateStr = (date: Date) => date.toISOString().split('T')[0]

  return {
    weekStartDate: toDateStr(nextMonday),
    weekEndDate: toDateStr(nextSunday)
  }
}
