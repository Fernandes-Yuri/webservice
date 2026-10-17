import type { GroceryIngredient } from './gateway'
import type { EditionQuote } from './grocery-editorial'
import type { RetailCard, RetailMarket } from './grocery-retail'

export type CatalogEntry = {
  key: string; name: string; category: string; active: boolean; updatedAt: string | null
  ingredient: GroceryIngredient | null; cards: RetailCard[]
}

/** Agrupa apenas por vínculo explícito, sem associar alimentos pelo nome. */
export function buildCatalog(ingredients: GroceryIngredient[], cards: RetailCard[]): CatalogEntry[] {
  const slugs = new Set(ingredients.map(i => i.slug))
  const grouped = new Map<string, RetailCard[]>()
  for (const card of cards) {
    if (card.linked_ingredient_slug && slugs.has(card.linked_ingredient_slug)) {
      const group = grouped.get(card.linked_ingredient_slug) || []
      group.push(card); grouped.set(card.linked_ingredient_slug, group)
    }
  }
  const entries = [
    ...ingredients.map(ingredient => {
      const products = grouped.get(ingredient.slug) || []
      // A categoria de corredor pertence ao produto/embalagem. `group` no
      // ingrediente é um agrupador legado para planejamento, não uma categoria.
      const representative = products.find(card => card.active) || products[0]
      return { key: 'ingredient:' + ingredient.slug, name: ingredient.name,
        category: representative?.category || ingredient.group || 'Sem categoria', active: ingredient.active,
        updatedAt: [ingredient.updated_at, ...products.map(card => card.updated_at)].filter((value): value is string => !!value).sort().at(-1) || null,
        ingredient, cards: products }
    }),
    ...cards.filter(card => !card.linked_ingredient_slug || !slugs.has(card.linked_ingredient_slug))
      .map(card => ({ key: `product:${card.id}`, name: card.name, category: card.category,
        active: card.active, updatedAt: card.updated_at || null, ingredient: null, cards: [card] })),
  ]
  return entries.sort((a, b) => {
    const aTime = a.updatedAt ? Date.parse(a.updatedAt) : 0
    const bTime = b.updatedAt ? Date.parse(b.updatedAt) : 0
    return (Number.isFinite(aTime) ? aTime : 0) - (Number.isFinite(bTime) ? bTime : 0)
      || a.name.localeCompare(b.name, 'pt-BR')
  })
}

export function packageLabel(card: Pick<RetailCard, 'package_net_value' | 'package_unit'>): string {
  const value = Number(card.package_net_value)
  if (!Number.isFinite(value) || value <= 0) return 'Definir embalagem'
  const unit = card.package_unit
  const converted = unit !== 'un' && value >= 1000 ? value / 1000 : value
  const label = unit === 'un' ? (value === 1 ? 'unidade' : 'unidades') : unit === 'g' ? (value >= 1000 ? 'kg' : 'g') : value >= 1000 ? 'L' : 'ml'
  return `${converted.toLocaleString('pt-BR', { maximumFractionDigits: 3 })} ${label}`
}

/** Uma embalagem nunca usa cotações de outra; ausência de preço não equivale a zero. */
export function productOffers(cardId: string, quotes: EditionQuote[], markets: RetailMarket[]): (EditionQuote & { market: RetailMarket })[] {
  return quotes.flatMap(quote => {
    const market = markets.find(m => m.id === quote.market_id && m.active)
    return quote.card_id === cardId && market ? [{ ...quote, market }] : []
  }).sort((a, b) => Number(a.price) - Number(b.price) || a.market.name.localeCompare(b.market.name))
}

export function usableOffer(quote: EditionQuote): boolean {
  return quote.confirmed && !!quote.product_store_url && Number.isFinite(Number(quote.price)) && Number(quote.price) > 0
}
