import type { NutritionFact, RetailCard, RetailSnapshot, RetailMarket, RetailQuoteInput } from './grocery-retail'
import { referenceIsStale } from './grocery-nutrition-reference'
import type { EditionQuote, EditionSnapshot } from './grocery-editorial'

export type TransferKind = 'catalog' | 'offers'
export const TRANSFER_LIMIT = 1000
export const TRANSFER_BYTES = 10 * 1024 * 1024
const DEFAULT_CLINICAL_TAGS = ['isDiabetesSafe', 'isHypertensionSafe']
export const CATALOG_VERSION = '3'
export const LEGACY_CATALOG_COLUMNS = ['versao_modelo', 'produto_id', 'ingrediente_slug', 'nome', 'categoria', 'imagem_url', 'embalagem', 'conteudo_embalagem', 'unidade_embalagem', 'nutrientes_json', 'ativo']
export const V2_CATALOG_COLUMNS = [...LEGACY_CATALOG_COLUMNS, 'imagem_credito', 'imagem_credito_url', 'preco_estimado', 'preco_referencia', 'mercado_id', 'mercado_nome', 'mercado_site', 'mercado_logo_url', 'preco_pesquisado_em', 'url_produto', 'atualizado_em', 'referencias_precos_json', 'situacao_cadastro']
export const CATALOG_COLUMNS = ['versao_modelo', 'produto_id', 'ingrediente_slug', 'codigo_barras_ean', 'nome', 'categoria', 'embalagem', 'conteudo_embalagem', 'unidade_embalagem', 'imagem_url', 'imagem_credito', 'imagem_credito_url', 'nutrientes_json', 'ativo', 'preco_estimado', 'situacao_cadastro']
const MARKET_FIELDS = ['preco', 'sku', 'url', 'estoque', 'data']
function activeMarkets(markets: RetailMarket[]): RetailMarket[] {
  return [...new Map(markets.filter(m => m.active).map(m => [m.id, m])).values()].sort((a, b) => a.id.localeCompare(b.id))
}
export function catalogColumns(markets: RetailMarket[] = []): string[] {
  return [...CATALOG_COLUMNS, ...activeMarkets(markets).flatMap(m => MARKET_FIELDS.map(field => `${field}_${m.id}`))]
}
export const OFFER_COLUMNS = ['versao_modelo', 'semana_id', 'produto_id', 'mercado_id', 'url_compra', 'preco', 'pesquisado_em', 'confirmado', 'condicoes', 'quantidade_minima', 'exige_clube']
export type TransferRow = { line: number; key: string; name: string; action: 'create' | 'update' | 'unchanged'; payload: Record<string, unknown>; before: Record<string, unknown> | null; changes: string[]; quotes?: RetailQuoteInput[]; reference?: { market_id: string; last_updated: string; price: number; product_store_url?: string | null } }
export type TransferPlan = { rows: TransferRow[]; errors: { line: number; message: string }[] }
export const columnsFor = (kind: TransferKind) => kind === 'catalog' ? CATALOG_COLUMNS : OFFER_COLUMNS
const FACT_MIRRORS: Record<string, string> = { calories: 'kcal_per_package', carbohydrates: 'carbs_g', protein: 'protein_g', fat: 'fat_g', fiber: 'fiber_g' }
function normalizedFacts(card: RetailCard): NutritionFact[] {
  if (Array.isArray(card.nutrition_facts)) return card.nutrition_facts.map(f => ({ ...f, value: Number(f.value) }))
  return [
    { key: 'calories', label: 'Calorias', unit: 'kcal', value: Number(card.kcal_per_package) },
    { key: 'carbohydrates', label: 'Carboidratos', unit: 'g', value: Number(card.carbs_g) },
    { key: 'protein', label: 'Proteínas', unit: 'g', value: Number(card.protein_g) },
    { key: 'fat', label: 'Gorduras', unit: 'g', value: Number(card.fat_g) },
    ...(card.fiber_g == null ? [] : [{ key: 'fiber', label: 'Fibras alimentares', unit: 'g', value: Number(card.fiber_g) }]),
  ]
}
function validateReference(value: unknown): NonNullable<NutritionFact['reference']> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Referência nutricional inválida.')
  const ref = value as Record<string, unknown>
  for (const key of ['food_id', 'food_name', 'source_name', 'source_version', 'source_url', 'nutrient_key', 'nutrient_unit', 'package_unit']) {
    if (typeof ref[key] !== 'string' || !ref[key]) throw new Error('Referência nutricional incompleta.')
  }
  for (const key of ['basis_g', 'value_per_100g', 'suggested_value', 'package_amount', 'package_mass_g']) {
    if (typeof ref[key] !== 'number' || !Number.isFinite(ref[key]) || Number(ref[key]) < 0) throw new Error('Referência nutricional com medida inválida.')
  }
  if (!['g', 'ml', 'un'].includes(String(ref.package_unit))) throw new Error('Unidade da referência nutricional inválida.')
  return value as NonNullable<NutritionFact['reference']>
}
function canonicalPackageDisplay(value: unknown, unit: unknown): string {
  return Number.isFinite(Number(value)) && Number(value) > 0 && ['g', 'ml', 'un'].includes(String(unit))
    ? `${Number(value)} ${String(unit)}` : ''
}

// Quoting protects delimiters/newlines; the reversible apostrophe protects spreadsheet formulas.
function encodeCell(value: unknown): string {
  let text = value == null ? '' : typeof value === 'number' ? String(value).replace('.', ',') : String(value)
  if (/^[=+\-@\t\r']/.test(text)) text = "'" + text
  return '"' + text.replace(/"/g, '""') + '"'
}
function decodeCell(value: string): string { return /^'[=+\-@\t\r']/.test(value) ? value.slice(1) : value }
export function writeCsv(columns: string[], rows: Record<string, unknown>[]): string {
  return '\uFEFF' + columns.join(';') + '\r\n' + rows.map(row => columns.map(col => encodeCell(row[col])).join(';')).join('\r\n') + (rows.length ? '\r\n' : '')
}
function catalogRow(c: RetailCard, markets: RetailMarket[]): Record<string, unknown> {
  const row: Record<string, unknown> = { versao_modelo: CATALOG_VERSION, produto_id: c.id, ingrediente_slug: c.linked_ingredient_slug,
    codigo_barras_ean: c.barcode_ean || '', nome: c.name, categoria: c.category, imagem_url: c.image_url,
    imagem_credito: c.image_credit || '', imagem_credito_url: c.image_credit_url || '',
    embalagem: canonicalPackageDisplay(c.package_net_value, c.package_unit), conteudo_embalagem: Number(c.package_net_value),
    unidade_embalagem: c.package_unit, nutrientes_json: JSON.stringify(normalizedFacts(c)), ativo: c.active ? 'sim' : 'nao',
    preco_estimado: Number(c.price_avg), situacao_cadastro: 'cadastrado' }
  for (const market of activeMarkets(markets)) {
    const quote = c.markets.find(q => q.market_id === market.id)
    if (!quote) continue
    row[`preco_${market.id}`] = Number(quote.price)
    row[`sku_${market.id}`] = quote.product_sku || ''
    row[`url_${market.id}`] = quote.product_store_url || ''
    row[`estoque_${market.id}`] = quote.in_stock === true ? 'sim' : 'nao'
    row[`data_${market.id}`] = quote.last_updated.slice(0, 10)
  }
  return row
}
export function exportCatalog(cards: RetailCard[], markets: RetailMarket[] = []): string {
  return writeCsv(catalogColumns(markets), cards.map(c => catalogRow(c, markets)))
}
/** Existing products and ingredients without a product card, ready to complete. */
export function exportCatalogForCompletion(cards: RetailCard[], ingredients: RetailSnapshot['ingredients'] = [], markets: RetailMarket[] = []): string {
  const seenProductIds = new Set<string>()
  const rows = cards.filter(c => {
    if (seenProductIds.has(c.id)) return false
    seenProductIds.add(c.id)
    return true
  }).map(c => catalogRow(c, markets))
  const usedIds = new Set(cards.map(c => c.id))
  const seenIngredientSlugs = new Set<string>()
  for (const ingredient of ingredients) {
    if (seenIngredientSlugs.has(ingredient.slug) || cards.some(card => card.linked_ingredient_slug === ingredient.slug)) continue
    seenIngredientSlugs.add(ingredient.slug)
    const base = `pendente-${ingredient.slug}`
    let id = base, suffix = 2
    while (usedIds.has(id)) id = `${base}-${suffix++}`
    usedIds.add(id)
    rows.push({ versao_modelo: CATALOG_VERSION, produto_id: id, ingrediente_slug: ingredient.slug, nome: ingredient.name, categoria: ingredient.group || '', imagem_credito: '', imagem_credito_url: '', unidade_embalagem: { kg: 'g', L: 'ml', un: 'un' }[ingredient.unit], ativo: ingredient.active === false ? 'nao' : 'sim', situacao_cadastro: 'preencher' })
  }
  return writeCsv(catalogColumns(markets), rows)
}
export function exportOffers(snapshot: EditionSnapshot): string {
  return writeCsv(OFFER_COLUMNS, snapshot.quotes.map(q => ({ versao_modelo: '1', semana_id: snapshot.edition.id, produto_id: q.card_id, mercado_id: q.market_id, url_compra: q.product_store_url, preco: Number(q.price), pesquisado_em: q.researched_at, confirmado: q.confirmed ? 'sim' : 'nao', condicoes: q.conditions, quantidade_minima: q.minimum_quantity, exige_clube: q.membership_required ? 'sim' : 'nao' })))
}

/** Strict semicolon CSV, including escaped quotes, embedded newlines and Excel BOM. */
function readCsv(content: string): { line: number; cells: string[] }[] {
  const input = content.replace(/^\uFEFF/, '')
  const rows: { line: number; cells: string[] }[] = []
  let cells: string[] = [], cell = '', quoted = false, closed = false, line = 1, start = 1
  for (let i = 0; i <= input.length; i++) {
    const ch = input[i]
    if (quoted) {
      if (ch === '"') { if (input[i + 1] === '"') { cell += '"'; i++ } else { quoted = false; closed = true } }
      else if (ch === undefined) throw new Error(`Linha ${start}: aspas não foram fechadas.`)
      else { cell += ch; if (ch === '\n') line++ }
      continue
    }
    if (ch === '"' && !cell && !closed) { quoted = true; continue }
    if (ch === ';' || ch === '\n' || ch === '\r' || ch === undefined) {
      cells.push(decodeCell(cell)); cell = ''; closed = false
      if (ch !== ';') {
        if (cells.some(c => c.trim())) rows.push({ line: start, cells })
        cells = []
        if (ch === '\r' && input[i + 1] === '\n') i++
        line++; start = line
      }
    } else {
      if (closed || ch === '"') throw new Error(`Linha ${start}: caractere fora das aspas. Use o modelo CSV separado por ponto e vírgula.`)
      cell += ch
    }
  }
  return rows
}
const numericFields = { conteudo_embalagem: 'package_net_value', preco_estimado: 'price_avg' } as const
const cardFields = { codigo_barras_ean: 'barcode_ean', nome: 'name', categoria: 'category', imagem_url: 'image_url', imagem_credito: 'image_credit', imagem_credito_url: 'image_credit_url', embalagem: 'package_display', unidade_embalagem: 'package_unit', ingrediente_slug: 'linked_ingredient_slug', ativo: 'active', ...numericFields } as const
function decimal(text: string, label: string, max: number, allowZero = false): number {
  if (!/^\d+([.,]\d{1,2})?$/.test(text)) throw new Error(`${label}: informe um número com até duas casas, sem separador de milhar.`)
  const number = Number(text.replace(',', '.'))
  if (!Number.isFinite(number) || number > max || (allowZero ? number < 0 : number <= 0)) throw new Error(`${label}: valor fora do intervalo permitido.`)
  return number
}
function boolean(text: string, label: string): boolean { if (text === 'sim') return true; if (text === 'nao') return false; throw new Error(`${label}: use sim ou nao.`) }
function identifier(text: string, label: string) { if (!/^[A-Za-z0-9_-]{1,100}$/.test(text)) throw new Error(`${label}: use um identificador de até 100 letras, números, hífens ou sublinhados.`); return text }
function url(text: string, label: string, https = false) {
  try { const value = new URL(text); if (!(https ? value.protocol === 'https:' : ['http:', 'https:'].includes(value.protocol)) || value.username || value.password) throw new Error() }
  catch { throw new Error(`${label}: informe uma URL ${https ? 'HTTPS' : 'HTTP/HTTPS'} válida.`) }
}
function textRequired(payload: Record<string, unknown>, key: string, label: string, max: number) {
  if (typeof payload[key] !== 'string' || !String(payload[key]).trim() || String(payload[key]).length > max) throw new Error(`${label}: obrigatório, até ${max} caracteres.`)
}
function normalizeCard(card: RetailCard): Record<string, unknown> {
  const { markets: _markets, ...fields } = card; void _markets
  const payload: Record<string, unknown> = { ...fields, nutrition_facts: normalizedFacts(card) }
  payload.package_display = canonicalPackageDisplay(payload.package_net_value, payload.package_unit)
  if (payload.barcode_ean == null) payload.barcode_ean = null
  if (payload.fiber_g == null) payload.fiber_g = null
  if (payload.image_credit == null) payload.image_credit = null
  if (payload.image_credit_url == null) payload.image_credit_url = null
  for (const key of Object.values(numericFields)) payload[key] = Number(payload[key])
  for (const key of Object.values(FACT_MIRRORS)) if (key !== 'fiber_g') payload[key] = Number(payload[key] || 0)
  if (payload.fiber_g != null) payload.fiber_g = Number(payload.fiber_g)
  return payload
}
function normalizeQuote(quote: EditionQuote): Record<string, unknown> {
  return { card_id: quote.card_id, market_id: quote.market_id, price: Number(quote.price), product_store_url: quote.product_store_url, researched_at: new Date(quote.researched_at).toISOString(), confirmed: quote.confirmed, conditions: quote.conditions, minimum_quantity: quote.minimum_quantity, membership_required: quote.membership_required }
}
export function planTransfer(kind: TransferKind, csv: string, catalog: RetailSnapshot, edition: EditionSnapshot | null, now = Date.now()): TransferPlan {
  const plan: TransferPlan = { rows: [], errors: [] }
  try {
    if (new TextEncoder().encode(csv).length > TRANSFER_BYTES) throw new Error('O CSV deve ter no máximo 10 MiB.')
    const parsed = readCsv(csv), columns = columnsFor(kind), header = parsed.shift()
    const v3 = kind === 'catalog' && parsed.some(row => row.cells[header?.cells.indexOf('versao_modelo') ?? -1] === '3')
    const marketIds = kind === 'catalog' ? (header?.cells || []).filter(c => c.startsWith('preco_') && c !== 'preco_estimado' && c !== 'preco_referencia' && c !== 'preco_pesquisado_em').map(c => c.slice(6)) : []
    const allowed = kind === 'catalog' ? (v3 ? [...CATALOG_COLUMNS, ...marketIds.flatMap(id => MARKET_FIELDS.map(f => `${f}_${id}`))] : [...V2_CATALOG_COLUMNS, 'codigo_barras_ean']) : columns
    const required = kind === 'catalog' ? (v3 ? CATALOG_COLUMNS : LEGACY_CATALOG_COLUMNS) : columns
    if (!header || new Set(header.cells).size !== header.cells.length || header.cells.some(c => !allowed.includes(c)) || required.some(c => !header.cells.includes(c))) throw new Error('Cabeçalho incompatível. Baixe o modelo atual de catálogo ou ofertas.')
    if (marketIds.length > 10) throw new Error('O catálogo permite até 10 supermercados por linha.')
    if (marketIds.some(id => !catalog.markets.some(m => m.id === id))) throw new Error('Mercado não cadastrado no cabeçalho.')
    if (!parsed.length) throw new Error('O arquivo contém apenas o cabeçalho. Preencha ao menos uma linha.')
    if (parsed.length > TRANSFER_LIMIT) throw new Error(`Importe até ${TRANSFER_LIMIT} linhas por lote.`)
    if (kind === 'offers' && !edition) throw new Error('Selecione a semana para importar ofertas.')
    const seen = new Set<string>()
    for (const row of parsed) {
      try {
        if (row.cells.length !== header.cells.length) throw new Error('Quantidade de colunas diferente do cabeçalho.')
        const values = Object.fromEntries(header.cells.map((key, index) => [key, row.cells[index].trim()]))
        const expectedVersion = kind === 'catalog' ? CATALOG_VERSION : '1'
        if (values.versao_modelo !== expectedVersion && !(kind === 'catalog' && !v3 && values.versao_modelo === '2')) throw new Error(`versao_modelo deve ser ${expectedVersion}.`)
        const id = identifier(values.produto_id, 'produto_id')
        const key = kind === 'catalog' ? id : JSON.stringify([id, identifier(values.mercado_id, 'mercado_id')])
        if (seen.has(key)) throw new Error('Identificador repetido no lote. Use uma linha por produto ou por produto e mercado.')
        seen.add(key)
        let before: Record<string, unknown> | null, payload: Record<string, unknown>
        let reference: TransferRow['reference']
        const quotes: RetailQuoteInput[] = []
        let quotesChanged = false
        if (kind === 'catalog') {
          const existing = catalog.cards.find(c => c.id === id)
          before = existing ? normalizeCard(existing) : null
          payload = before ? { ...before } : { id, barcode_ean: null, linked_ingredient_slug: null, clinical_tags: [], fiber_g: null, image_credit: null, image_credit_url: null, nutrition_facts: [], price_avg: 0 }
          for (const [column, field] of Object.entries(cardFields)) {
            if (!values[column]) continue // Empty cells preserve existing values; new required fields are validated below.
            if (column in numericFields) payload[field] = decimal(values[column], column, 99999999.99)
            else if (column === 'ativo') payload[field] = boolean(values[column], column)
            else if (column === 'imagem_credito_url') {
              url(values[column], 'imagem_credito_url', false)
              payload[field] = values[column]
            }
            else payload[field] = values[column]
          }
          // The numeric content and unit are the source of truth. Never keep a
          // second, potentially contradictory, free-text package quantity.
          payload.package_display = canonicalPackageDisplay(payload.package_net_value, payload.package_unit)
          if (values.nutrientes_json) {
            let facts: unknown
            try { facts = JSON.parse(values.nutrientes_json) } catch { throw new Error('nutrientes_json: informe uma lista JSON válida de nutrientes.') }
            if (!Array.isArray(facts) || facts.length > 100) throw new Error('nutrientes_json: informe uma lista com até 100 nutrientes.')
            const keys = new Set<string>()
            const normalized = facts.map((fact, index): NutritionFact => {
              if (!fact || typeof fact !== 'object' || Array.isArray(fact)) throw new Error(`nutrientes_json[${index}]: formato inválido.`)
              const item = fact as Record<string, unknown>
              if (typeof item.key !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(item.key) || keys.has(item.key)) throw new Error(`nutrientes_json[${index}].key: identificador inválido ou repetido.`)
              if (typeof item.label !== 'string' || !item.label.trim() || item.label.length > 100) throw new Error(`nutrientes_json[${index}].label: informe um nome de até 100 caracteres.`)
              if (typeof item.unit !== 'string' || !item.unit.trim() || item.unit.length > 20) throw new Error(`nutrientes_json[${index}].unit: informe uma unidade de até 20 caracteres.`)
              const value = typeof item.value === 'number' ? item.value : Number.NaN
              if (!Number.isFinite(value) || value < 0 || value > 9999999999.99) throw new Error(`nutrientes_json[${index}].value: informe um número não negativo válido.`)
              keys.add(item.key)
              return { key: item.key, label: item.label.trim(), unit: item.unit.trim(), value, ...(item.reference ? { reference: validateReference(item.reference) } : {}) }
            })
            payload.nutrition_facts = normalized
            payload.kcal_per_package = 0; payload.carbs_g = 0; payload.protein_g = 0; payload.fat_g = 0; payload.fiber_g = null
            for (const fact of normalized) if (FACT_MIRRORS[fact.key]) payload[FACT_MIRRORS[fact.key]] = fact.value
            if (!keys.has('fiber')) payload.fiber_g = null
          }
          if (referenceIsStale(payload.nutrition_facts as NutritionFact[], String(payload.name), Number(payload.package_net_value), String(payload.package_unit))) throw new Error('A referência nutricional não corresponde ao nome, conteúdo ou unidade da embalagem. Recalcule os nutrientes antes de importar.')
          if (values.mercado_id || values.preco_pesquisado_em || values.preco_referencia || values.url_produto) {
            if (!values.mercado_id || !values.preco_pesquisado_em || !values.preco_referencia) throw new Error('Informe mercado_id, preco_referencia e preco_pesquisado_em juntos.')
            const market = catalog.markets.find(m => m.id === values.mercado_id)
            if (!market) throw new Error('mercado_id não cadastrado. Use o identificador de um mercado do portal.')
            const price = decimal(values.preco_referencia, 'preco_referencia', 99999999.99)
            const researched = values.preco_pesquisado_em
            const parts = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.exec(researched)
            if (!parts || Number(parts[2]) < 1 || Number(parts[2]) > 12 || Number(parts[3]) < 1 || Number(parts[3]) > new Date(Date.UTC(Number(parts[1]), Number(parts[2]), 0)).getUTCDate() || (parts[4] && (Number(parts[4]) > 23 || Number(parts[5]) > 59 || Number(parts[6]) > 59)) || !Number.isFinite(Date.parse(researched))) throw new Error('preco_pesquisado_em: use uma data válida (AAAA-MM-DD ou ISO com fuso).')
            const last_updated = new Date(researched).toISOString()
            if (Date.parse(last_updated) > now) throw new Error('A data da pesquisa não pode estar no futuro.')
            const prior = existing?.markets.find(m => m.market_id === market.id)
            const product_store_url = values.url_produto || prior?.product_store_url || null
            if (product_store_url) url(product_store_url, 'url_produto')
            if (!prior || Number(prior.price) !== price || new Date(prior.last_updated).toISOString() !== last_updated || (prior.product_store_url || null) !== product_store_url) {
              if (!market.active) throw new Error('O mercado precisa estar ativo para registrar uma referência de preço.')
              reference = { market_id: market.id, price, last_updated, product_store_url }
            }
          }
          if (reference) { quotes.push(reference); quotesChanged = true }
          if (values.codigo_barras_ean && !/^\d{13}$/.test(values.codigo_barras_ean)) throw new Error('codigo_barras_ean: informe 13 dígitos.')
          if (values.versao_modelo === '3') for (const marketId of marketIds) {
            const priceText = values[`preco_${marketId}`]
            if (!priceText) continue
            const price = decimal(priceText, `preco_${marketId}`, 99999999.99)
            const product_sku = values[`sku_${marketId}`] || null
            if (product_sku && (product_sku.length > 200 || /[\x00-\x1f\x7f]/.test(product_sku))) throw new Error(`sku_${marketId}: até 200 caracteres, sem caracteres de controle.`)
            const product_store_url = values[`url_${marketId}`] || null
            if (product_store_url) url(product_store_url, `url_${marketId}`)
            const in_stock = values[`estoque_${marketId}`] ? boolean(values[`estoque_${marketId}`], `estoque_${marketId}`) : true
            const date = values[`data_${marketId}`] || new Date(now).toISOString().slice(0, 10)
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) throw new Error(`data_${marketId}: use uma data válida AAAA-MM-DD.`)
            if (date > new Date(now).toISOString().slice(0, 10)) throw new Error(`data_${marketId}: a data não pode estar no futuro.`)
            const prior = existing?.markets.find(q => q.market_id === marketId)
            const changed = !prior || Number(prior.price) !== price || (prior.product_sku || null) !== product_sku || (prior.product_store_url || null) !== product_store_url || (prior.in_stock === true) !== in_stock || prior.last_updated.slice(0, 10) !== date
            if (changed && !catalog.markets.find(m => m.id === marketId)?.active) throw new Error('O mercado precisa estar ativo para registrar uma referência de preço.')
            quotesChanged ||= changed
            quotes.push({ market_id: marketId, price, product_sku, product_store_url, in_stock, last_updated: changed ? new Date(date).toISOString() : prior!.last_updated })
          }
          if (values.versao_modelo === '3' && !values.preco_estimado && quotes.length) payload.price_avg = Math.round(quotes.reduce((sum, q) => sum + Number(q.price), 0) / quotes.length * 100) / 100
          // Every item in this curated catalog is intended for both condition-specific storefronts.
          payload.clinical_tags = DEFAULT_CLINICAL_TAGS
          for (const [field, label, max] of [['name','nome',200],['category','categoria',100],['package_display','embalagem',100],['package_unit','unidade_embalagem',2]] as const) textRequired(payload, field, label, max)
          if (payload.package_net_value === undefined) throw new Error('conteudo_embalagem: obrigatório para um produto novo.')
          if (!existing && !values.nutrientes_json) throw new Error('nutrientes_json: obrigatório para um produto novo.')
          if (typeof payload.active !== 'boolean') throw new Error('ativo: obrigatório para um produto novo (sim/nao).')
          if (!['g','ml','un'].includes(String(payload.package_unit))) throw new Error('unidade_embalagem: use g, ml ou un.')
          if (payload.package_unit === 'un' && !Number.isInteger(payload.package_net_value)) throw new Error('Conteúdo em unidades deve ser inteiro.')
          if (payload.image_url) url(String(payload.image_url), 'imagem_url', true)
          if (payload.image_credit && (typeof payload.image_credit !== 'string' || payload.image_credit.length > 500)) throw new Error('imagem_credito: até 500 caracteres.')
          if (payload.image_credit_url && (typeof payload.image_credit_url !== 'string' || payload.image_credit_url.length > 1000)) throw new Error('imagem_credito_url: até 1000 caracteres.')
          if (typeof payload.price_avg !== 'number' || !Number.isFinite(payload.price_avg) || payload.price_avg <= 0) throw new Error('preco_estimado: informe o preço real da embalagem, maior que zero. Para atualizar sem informar preço, o produto precisa já ter um preço cadastrado.')
          if (payload.linked_ingredient_slug) {
            const ingredient = catalog.ingredients.find(i => i.slug === payload.linked_ingredient_slug)
            if (!ingredient) throw new Error('ingrediente_slug não cadastrado. Cadastre o ingrediente ou corrija seu identificador.')
            if (catalog.cards.some(c => c.id !== id && c.linked_ingredient_slug === payload.linked_ingredient_slug && c.package_unit !== payload.package_unit)) throw new Error('Este alimento tem outras embalagens em outra unidade. Ajuste essas embalagens antes de mudar a medida.')
          }
        } else {
          if (values.semana_id !== edition!.edition.id) throw new Error('semana_id não corresponde à semana selecionada.')
          const product = catalog.cards.find(c => c.id === id)
          const market = catalog.markets.find(m => m.id === values.mercado_id)
          const existing = edition!.quotes.find(q => q.card_id === id && q.market_id === values.mercado_id)
          before = existing ? normalizeQuote(existing) : null
          payload = before ? { ...before } : { card_id: id, market_id: values.mercado_id, conditions: '', minimum_quantity: 1, membership_required: false }
          if (!product || !market) throw new Error('Produto ou supermercado não cadastrado. Use os identificadores disponíveis no portal.')
          if (values.preco) payload.price = decimal(values.preco, 'preco', 99999999.99)
          if (values.url_compra) payload.product_store_url = values.url_compra
          if (values.pesquisado_em) {
            const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.exec(values.pesquisado_em)
            if (!parts || Number(parts[2]) < 1 || Number(parts[2]) > 12 || Number(parts[3]) < 1 || Number(parts[3]) > new Date(Date.UTC(Number(parts[1]), Number(parts[2]), 0)).getUTCDate() || Number(parts[4]) > 23 || Number(parts[5]) > 59 || Number(parts[6]) > 59 || !Number.isFinite(Date.parse(values.pesquisado_em))) throw new Error('pesquisado_em: use uma data válida em ISO com fuso, por exemplo 2026-10-16T12:00:00-03:00.')
            payload.researched_at = new Date(values.pesquisado_em).toISOString()
          }
          if (values.confirmado) payload.confirmed = boolean(values.confirmado, 'confirmado')
          if (values.condicoes) payload.conditions = values.condicoes
          if (values.quantidade_minima) { payload.minimum_quantity = decimal(values.quantidade_minima, 'quantidade_minima', 999); if (!Number.isInteger(payload.minimum_quantity)) throw new Error('quantidade_minima deve ser inteira.') }
          if (values.exige_clube) payload.membership_required = boolean(values.exige_clube, 'exige_clube')
          if (payload.price === undefined || !payload.researched_at || typeof payload.confirmed !== 'boolean') throw new Error('preco, pesquisado_em e confirmado são obrigatórios para uma oferta nova.')
          if (Date.parse(String(payload.researched_at)) > now) throw new Error('A data da pesquisa não pode estar no futuro.')
          // Existing drafts without links can be exported/reimported unchanged, never auto-confirmed.
          if (payload.product_store_url) url(String(payload.product_store_url), 'url_compra')
          else if (!before || payload.confirmed) throw new Error('url_compra é obrigatória para uma oferta nova ou confirmada.')
          if (String(payload.conditions).length > 2000) throw new Error('condicoes: máximo de 2000 caracteres.')
        }
        const changes = Object.keys(payload).filter(field => JSON.stringify(payload[field]) !== JSON.stringify(before?.[field]))
        if (quotesChanged) changes.push('referencias_precos')
        const action = before ? (changes.length ? 'update' : 'unchanged') : 'create'
        if (kind === 'offers' && action !== 'unchanged' && (!catalog.cards.find(c => c.id === id)?.active || !catalog.markets.find(m => m.id === values.mercado_id)?.active)) throw new Error('Produto e supermercado devem estar ativos para criar ou alterar ofertas.')
        plan.rows.push({ line: row.line, key, name: kind === 'catalog' ? String(payload.name) : `${catalog.cards.find(c => c.id === id)!.name} • ${catalog.markets.find(m => m.id === values.mercado_id)!.name}`, action, payload, before, changes, ...(kind === 'catalog' ? { quotes } : {}), ...(reference ? { reference } : {}) })
      } catch (e) { plan.errors.push({ line: row.line, message: e instanceof Error ? e.message : 'Linha inválida.' }) }
    }
  } catch (e) { plan.errors.push({ line: 1, message: e instanceof Error ? e.message : 'CSV inválido.' }) }
  if (kind === 'catalog' && !plan.errors.length) {
    const groups = new Map<string, TransferRow[]>()
    for (const row of plan.rows.filter(r => r.action !== 'unchanged' && r.payload.linked_ingredient_slug)) {
      const slug = String(row.payload.linked_ingredient_slug)
      groups.set(slug, [...(groups.get(slug) || []), row])
    }
    for (const rows of groups.values()) {
      const renaming = rows.some(r => r.action === 'create' || r.changes.includes('name') || r.changes.includes('linked_ingredient_slug'))
      if (renaming && new Set(rows.map(r => r.payload.name)).size > 1) {
        for (const row of rows) plan.errors.push({ line: row.line, message: 'Embalagens do mesmo ingrediente devem receber um único nome. Ajuste os nomes das linhas que serão gravadas.' })
      }
    }
  }
  return plan
}
