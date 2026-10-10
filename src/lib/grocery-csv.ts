import type { GroceryIngredient } from './gateway'

const COLUMNS = ['slug', 'name', 'unit', 'active', 'source', 'price_avg',
  'sale_price', 'sale_size', 'sale_unit', 'minimum', 'step', 'grams_per_unit', 'group'] as const

export function exportGroceryCsv(items: GroceryIngredient[]): string {
  const escape = (value: unknown): string => {
    let text = value == null ? '' : typeof value === 'number' ? String(value).replace('.', ',') : String(value)
    // Evita que nomes e grupos sejam interpretados como fórmulas na planilha.
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text
    return '"' + text.replace(/"/g, '""') + '"'
  }
  return '\uFEFF' + COLUMNS.join(';') + '\r\n' + items.map(item =>
    COLUMNS.map(column => escape(item[column])).join(';')).join('\r\n') + '\r\n'
}
