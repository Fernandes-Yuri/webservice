import type { RetailCard, RetailCardInput, RetailFoodInput, RetailMarket, RetailQuoteInput } from './grocery-retail'

export type CurationPackageUnit = 'g' | 'kg' | 'ml' | 'L' | 'un'
export type CurationQuoteDraft = {
  market_id: string; price: string; product_sku: string; product_store_url: string
  in_stock: boolean; date: string; existing: boolean; last_updated?: string; last_verified_at?: string
}

export function curationQuoteDrafts(markets: RetailMarket[], card?: RetailCard, today = new Date().toISOString().slice(0, 10)): CurationQuoteDraft[] {
  return markets.filter(m => m.active).map(market => {
    const quote = card?.markets.find(q => q.market_id === market.id)
    return { market_id: market.id, price: quote ? String(quote.price) : '', product_sku: quote?.product_sku || '',
      product_store_url: quote?.product_store_url || '', in_stock: quote?.in_stock ?? true,
      date: quote?.last_updated.slice(0, 10) || today, existing: !!quote,
      last_updated: quote?.last_updated, last_verified_at: quote?.last_verified_at }
  })
}

function decimalCents(value: string): number {
  const normalized = value.trim().replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) throw new Error('Use um valor com até duas casas decimais.')
  const [whole, fraction = ''] = normalized.split('.')
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > 9999999999) throw new Error('Informe um valor positivo de até R$ 99.999.999,99.')
  return cents
}

export function curationAverage(rows: CurationQuoteDraft[]): number | null {
  try {
    const prices = rows.filter(row => row.price.trim()).map(row => decimalCents(row.price))
    return prices.length ? Math.floor((prices.reduce((sum, cents) => sum + cents, 0) + prices.length / 2) / prices.length) / 100 : null
  } catch { return null }
}

export function curationPackage(value: string, unit: CurationPackageUnit): Pick<RetailCard, 'package_net_value' | 'package_unit' | 'package_display'> {
  const amount = decimalCents(value) / 100
  const base = Math.round(amount * (unit === 'kg' || unit === 'L' ? 1000 : 1) * 100) / 100
  if (base > 99999999.99 || (unit === 'un' && !Number.isInteger(base))) throw new Error('Confira o conteúdo da embalagem; unidades devem ser inteiras.')
  return { package_net_value: base, package_unit: unit === 'kg' ? 'g' : unit === 'L' ? 'ml' : unit, package_display: `${amount} ${unit}` }
}

export function curationEan(value?: string | null): string | null {
  const ean = value?.trim()
  if (!ean) return null
  if (!/^\d{13}$/.test(ean)) throw new Error('Informe um EAN-13 com 13 dígitos.')
  const sum = [...ean.slice(0, 12)].reduce((total, digit, i) => total + Number(digit) * (i % 2 ? 3 : 1), 0)
  if ((10 - sum % 10) % 10 !== Number(ean[12])) throw new Error('Confira o dígito verificador do EAN-13.')
  return ean
}

export function curationFood(card: RetailCardInput, rows: CurationQuoteDraft[], today = new Date().toISOString().slice(0, 10)): RetailFoodInput {
  if (rows.length > 10 || new Set(rows.map(row => row.market_id)).size !== rows.length) throw new Error('A ficha permite até 10 supermercados distintos.')
  const quotes: RetailQuoteInput[] = rows.flatMap<RetailQuoteInput>(row => {
    if (!row.price.trim()) return row.existing ? [{ market_id: row.market_id, price: null }] : []
    const price = (decimalCents(row.price) / 100).toFixed(2)
    const date = new Date(row.date + 'T00:00:00Z')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.date) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== row.date || row.date > today) throw new Error('Confira a data da checagem; ela não pode estar no futuro.')
    const productUrl = row.product_store_url.trim()
    if (productUrl) {
      let url: URL
      try { url = new URL(productUrl) } catch { throw new Error('Informe links HTTP ou HTTPS válidos para os produtos.') }
      if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Informe links HTTP ou HTTPS válidos para os produtos.')
    }
    const unchangedDate = row.last_updated?.slice(0, 10) === row.date
    return [{ market_id: row.market_id, price, product_sku: row.product_sku.trim() || null,
      product_store_url: productUrl || null, in_stock: row.in_stock,
      last_updated: unchangedDate ? row.last_updated : date.toISOString(),
      last_verified_at: unchangedDate && row.last_verified_at ? row.last_verified_at : date.toISOString() }]
  })
  // Automatic consolidation is authoritative in PostgreSQL; never send the old card price as an override.
  const { price_avg: _manualPrice, ...automaticCard } = card
  void _manualPrice
  return { card: { ...automaticCard, barcode_ean: curationEan(card.barcode_ean) }, quotes }
}
