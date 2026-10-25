export type RetailNumber = number | string
export type CartType = 'VTEX' | 'SHOPIFY' | 'CUSTOM_PARAM' | 'ASSISTED'
export type RetailMarket = { id: string; name: string; logo_url: string; website_url: string; active: boolean; cart_type?: CartType; cart_url_template?: string | null }
export type RetailQuote = {
  market_id: string; market_name: string; market_logo_url: string; website_url: string
  price: RetailNumber; product_store_url: string | null; last_updated: string
  product_sku?: string | null; in_stock?: boolean; last_verified_at?: string
}
export type NutritionFact = { key: string; label: string; unit: string; value: RetailNumber; reference?: import('./grocery-nutrition-reference').NutrientReference }
export type RetailCard = {
  id: string; name: string; category: string; image_url: string; package_display: string; updated_at?: string
  barcode_ean?: string | null; image_credit?: string | null; image_credit_url?: string | null
  package_net_value: RetailNumber; package_unit: 'g' | 'ml' | 'un'; kcal_per_package: RetailNumber
  carbs_g: RetailNumber; protein_g: RetailNumber; fat_g: RetailNumber; fiber_g?: RetailNumber | null; price_avg: RetailNumber
  nutrition_facts: NutritionFact[]
  linked_ingredient_slug: string | null; clinical_tags: string[]; active: boolean; markets: RetailQuote[]
}
export type RetailSnapshot = {
  cards: RetailCard[]; markets: RetailMarket[]
  ingredients: { slug: string; name: string; unit: 'kg' | 'L' | 'un'; group?: string; minimum?: number; step?: number; grams_per_unit?: number | null; active?: boolean }[]
}
export type RetailCardInput = Omit<RetailCard, 'markets' | 'updated_at' | 'price_avg'> & { price_avg?: RetailNumber | null }
export type RetailFoodInput = { card: RetailCardInput; quotes?: RetailQuoteInput[] }
export type RetailMutation = { kind: 'food'; payload: RetailFoodInput } | { kind: 'card' | 'card_with_ingredient' | 'market' | 'quote' | 'remove_quote'; payload: Record<string, unknown> }
export type BasketRanking = {
  market_id: string; market_name: string; market_logo_url: string; website_url: string
  total_brl: RetailNumber; missing_items_count: number; is_best_deal: boolean; savings_vs_highest_brl: RetailNumber
}
export type RetailComparison = {
  total_items: number; total_planned_kcal: RetailNumber
  best_market: BasketRanking | null; market_rankings: BasketRanking[]
}

export type RetailQuoteInput = {
  market_id: string; price: RetailNumber | null; last_updated?: string
  product_store_url?: string | null; product_sku?: string | null; in_stock?: boolean; last_verified_at?: string
}
