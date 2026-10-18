import type { NutritionFact } from './grocery-retail'

export type NutrientReference = {
  food_id: string; food_name: string; source_name: string; source_version: string; source_url: string
  basis_g: number; value_per_100g: number; suggested_value: number; nutrient_key: string; nutrient_unit: string
  package_amount: number; package_unit: string; package_mass_g: number; density_g_per_ml: number | null
  density_source_url: string | null; query_name?: string; reviewed_at?: string
}
export type NutritionCandidate = {
  id: string; name: string; category: string; source_name: string; source_version: string; source_url: string
  nutrition_facts: NutritionFact[]
  unavailable_nutrients: { key: string; label: string; unit: string; status: string }[]
  conversion: { package_amount: number; package_unit: string; total_grams: number | null; density_g_per_ml: number | null
    density_source: string | null; density_url: string | null; requires_weight: boolean; method: string }
}

export function referenceIsStale(facts: NutritionFact[], name: string, amount: number, unit: string): boolean {
  return facts.some(fact => fact.reference && (fact.reference.package_amount !== amount ||
    fact.reference.package_unit !== unit || !!fact.reference.query_name && fact.reference.query_name !== name.trim()))
}
export function referenceWasEdited(fact: NutritionFact): boolean {
  return !!fact.reference && (Number(fact.value) !== fact.reference.suggested_value || fact.unit !== fact.reference.nutrient_unit)
}
