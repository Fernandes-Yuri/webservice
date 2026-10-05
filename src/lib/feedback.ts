import { listFeedback, type FeedbackItem } from '@/lib/gateway'

export interface FeedbackRecord {
  id: string
  userId?: string | null
  userEmail?: string | null
  userName?: string | null
  category: string
  title?: string | null
  message: string
  inputMethod?: string | null
  appVersion?: string | null
  deviceInfo?: string | null
  screenshotBase64?: string | null
  screenshotUrl?: string | null
  status: string
  isHighPriority?: boolean
  riskReason?: string | null
  createdAt: string
  updatedAt?: string | null
}

/** Mapeia o contrato do gateway e deriva a prioridade pela mesma regra de triagem. */
export function itemToRecord(item: FeedbackItem): FeedbackRecord {
  const risk = checkCriticalRisk(item.message, item.title ?? null)
  return {
    id: item.id,
    userId: item.userId,
    userEmail: item.userEmail,
    userName: item.userName,
    category: item.category,
    title: item.title,
    message: item.message,
    inputMethod: item.inputMethod,
    appVersion: item.appVersion,
    deviceInfo: item.deviceInfo,
    screenshotBase64: item.screenshotBase64 ?? null,
    screenshotUrl: null,
    status: item.status,
    isHighPriority: risk.isHighPriority,
    riskReason: risk.riskReason,
    createdAt: item.createdAt,
  }
}

/**
 * Lê todos os feedbacks via gateway — usado por /api/feedback/export.
 * Puxa em páginas até esgotar (o export quer a lista completa).
 */
export async function readFeedbacks(filters: { category?: string; status?: string; search?: string } = {}): Promise<FeedbackRecord[]> {
  const PAGE = 100
  const out: FeedbackRecord[] = []
  let page = 1
  // Limite de segurança: 50 páginas = 5.000 itens. Acima disso, algo está
  // errado (ou o produto tem um problema muito maior que um export).
  for (let i = 0; i < 50; i++) {
    const res = await listFeedback({ ...filters, page, limit: PAGE })
    out.push(...res.data.map(itemToRecord))
    if (page >= res.pagination.totalPages) break
    if (i === 49) throw new Error('A consulta excedeu 5.000 feedbacks; refine os filtros para evitar uma exportação parcial.')
    page++
  }
  return out
}

const CRITICAL_TERMS = [
  'não abre', 'nao abre', 'zerou', 'travou', 'trava',
  'perdi meus dados', 'perdi dados', 'emergência', 'emergencia',
  'socorro', 'parou de funcionar', 'parou', 'erro grave',
  'tela preta', 'tela branca', 'não funciona', 'nao funciona',
  'queda', 'desmaiou'
]

function checkCriticalRisk(message: string, title?: string | null) {
  const combined = `${title || ''} ${message}`.toLowerCase()
  for (const term of CRITICAL_TERMS) {
    if (combined.includes(term)) {
      return { isHighPriority: true, riskReason: `Contém termo crítico: "${term}"` }
    }
  }
  return { isHighPriority: false, riskReason: null }
}

