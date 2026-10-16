export const PLANNING_PERIODS = [7, 14, 30] as const
export type PlanningDays = typeof PLANNING_PERIODS[number]

import type { RetailCard, RetailMarket, RetailNumber } from './grocery-retail'

export type GroceryEdition = {
  id: string; title: string; starts_on: string; ends_on: string; region: string; notes: string
  revision: number; source_edition_id: string | null; created_at: string; updated_at: string
}
export type EditionQuote = {
  card_id: string; market_id: string; price: RetailNumber; product_store_url: string | null
  researched_at: string; confirmed: boolean; conditions: string; minimum_quantity: number; membership_required: boolean
}
export type PackItem = { card_id: string; quantity: number }
export type GroceryPack = {
  id: string; edition_id: string; name: string; description: string; cover_url: string | null
  market_id: string; planning_days: PlanningDays; pack_type: 'complete' | 'category'; category: string | null; items: PackItem[]
}
export type EditionSnapshot = { edition: GroceryEdition; quotes: EditionQuote[]; packs: GroceryPack[] }
export type EditionOperation = 'metadata' | 'quote' | 'remove_quote' | 'pack' | 'remove_pack'
export type EditorialAction = 'list' | 'create' | 'get' | 'save' | 'preview' | 'history' | 'publish' | 'release'
export type PackComparison = {
  market: RetailMarket; total_brl: RetailNumber; missing_items_count: number; is_best_deal: boolean
  conditions: { card_id: string; conditions: string; membership_required: boolean; minimum_quantity: number }[]
}
export type PackPreview = {
  pack: GroceryPack; market: RetailMarket | null; ready_for_review: boolean; issues: string[]
  total_brl: RetailNumber; total_planned_kcal: RetailNumber; comparison_complete: boolean
  savings_vs_highest_brl: RetailNumber | null; comparison: PackComparison[]
  items: { card_id: string; quantity: number; product: RetailCard | null; quote: EditionQuote | null; subtotal_brl: RetailNumber | null }[]
}
export type EditionPreview = { edition: GroceryEdition; packs: PackPreview[]; is_preview: true; ready_for_review: boolean; review_digest: string }

export type PublicationHistory = {
  current_publication_id: string | null
  publications: { id: string; version: number; source_revision: number; published_at: string; starts_on: string; ends_on: string; pack_count: number }[]
}
