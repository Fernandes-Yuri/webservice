import type { RetailCard, RetailNumber } from './grocery-retail'

/** Converte uma oferta da embalagem para a unidade base do ingrediente. */
export function ingredientUnitPrice(price: RetailNumber, card: Pick<RetailCard, 'package_net_value' | 'package_unit'>): number | null {
  const value = Number(price)
  const size = Number(card.package_net_value)
  if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(size) || size <= 0) return null
  return value / size * (card.package_unit === 'un' ? 1 : 1000)
}
