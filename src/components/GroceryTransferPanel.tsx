'use client'

import { useState } from 'react'
import { catalogColumns, TRANSFER_BYTES, type TransferPlan } from '@/lib/grocery-transfer'
import { catalogTransferKit, type CatalogKitMode } from '@/lib/grocery-transfer-kit'
import type { RetailSnapshot } from '@/lib/grocery-retail'
import { editorialRequest } from '@/lib/grocery-editorial-client'

const button = 'inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50'
type Result = { status: 'complete' | 'partial'; savedLines: number[]; message: string }
type Preview = { plan: TransferPlan; digest: string; result?: Result }
function download(name: string, content: Uint8Array<ArrayBuffer>) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/zip' }))
  const link = document.createElement('a'); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url)
}
export default function GroceryTransferPanel({ catalog, disabled, onApplied }: {
  catalog: RetailSnapshot; disabled: boolean; onApplied: () => Promise<void>
}) {
  const [csv, setCsv] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  function changeCsv(value: string) { setCsv(value); setPreview(null); setResult(null); setError('') }
  async function exportCurrent(mode: CatalogKitMode) {
    setBusy(true); setError('')
    try {
      const current = await editorialRequest<RetailSnapshot>('/api/admin/grocery-retail')
      const name = { catalog: 'kit-catalogo', completion: 'kit-alimentos-para-preencher', empty: 'kit-modelo-catalogo' }[mode]
      download(`${name}.zip`, catalogTransferKit(current, mode))
    } catch (e) { setError(e instanceof Error ? e.message : 'Não foi possível exportar o catálogo atualizado.') }
    finally { setBusy(false) }
  }
  async function run(action: 'preview' | 'apply') {
    setBusy(true); setError('')
    try {
      const data = await editorialRequest<Preview>('/api/admin/grocery-transfer', 'POST', { action, kind: 'catalog', csv, digest: action === 'apply' ? preview?.digest : undefined })
      if (action === 'preview') setPreview(data)
      else { setPreview(null); setResult(data.result || null); await onApplied() }
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha na transferência.'); if (action === 'apply') setPreview(null) }
    finally { setBusy(false) }
  }
  return <details className="rounded-2xl border border-slate-200 bg-white p-4">
    <summary className="cursor-pointer font-bold">Importar e exportar catálogo CSV</summary>
    <div className="mt-4 space-y-4">
      <p className="text-sm text-slate-600">Importe alimentos, embalagens e nutrientes em CSV UTF-8 separado por ponto e vírgula. Imagens são opcionais. O arquivo para preencher inclui os dados atuais, imagens, nutrientes, preços, mercados e datas. Edite o que faltar e use as linhas completas como exemplo.</p>
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={busy || disabled} onClick={() => void exportCurrent('empty')}>Baixar kit do modelo vazio</button>
        <button className={button} disabled={busy || disabled} onClick={() => void exportCurrent('catalog')}>Exportar kit do catálogo</button>
        <button className={button} disabled={busy || disabled} onClick={() => void exportCurrent('completion')}>Exportar kit completo para preencher</button>
      </div>
      <p className="text-sm text-slate-600">Cada download é um ZIP com catalogo.csv, INSTRUCOES-LLM.md e um modelo vazio de pendencias.csv. Extraia e entregue os arquivos à IA de sua preferência. As instruções explicam o padrão e os mercados ativos, orientam a pesquisa sem inventar dados e pedem fontes e pendências. Revise o resultado e importe somente o CSV do catálogo preenchido abaixo.</p>
      <p className="text-xs text-slate-500">Mantenha produto_id e ingrediente_slug para atualizar registros existentes. Células vazias preservam valores cadastrados. Novas embalagens precisam de conteúdo, unidade e nutrientes_json. Preços de edições semanais não são importados.</p>
      <fieldset disabled={busy} className="space-y-3">
        <label className="block text-sm font-semibold">Arquivo CSV<input aria-label="Arquivo CSV" className="mt-1 block w-full" type="file" accept=".csv,text/csv" onChange={async e => {
          const file = e.target.files?.[0]; if (!file) return
          changeCsv('')
          if (file.size > TRANSFER_BYTES) { setError('O arquivo deve ter no máximo 10 MiB.'); return }
          try { changeCsv(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())) } catch { setError('Salve o arquivo como CSV UTF-8.') }
        }} /></label>
        <label className="block text-sm font-semibold">Conteúdo CSV<textarea aria-label="Conteúdo CSV" className="mt-1 min-h-40 w-full rounded-xl border border-slate-300 p-3 font-mono text-xs" value={csv} onChange={e => changeCsv(e.target.value)} placeholder={catalogColumns(catalog.markets).join(';')} /></label>
      </fieldset>
      <p className="text-xs text-slate-600">No modelo V3, preencha preco_ID, sku_ID, url_ID, estoque_ID (sim/nao) e data_ID (AAAA-MM-DD) para cada mercado. Sem preço, o bloco é ignorado. Estoque vazio assume sim e data vazia usa hoje. Se preco_estimado ficar vazio, será calculada a média dos preços preenchidos. codigo_barras_ean aceita 13 dígitos; mantenha EAN e SKU como texto na planilha para preservar zeros iniciais. Planilhas V2 continuam aceitas. Créditos de imagem são opcionais. Importe até 1000 linhas por lote.</p>
      <button className={button} disabled={busy || disabled || !csv.trim()} onClick={() => void run('preview')}>{busy ? 'Processando...' : 'Validar e visualizar prévia'}</button>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {result && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm">{result.message}{result.status === 'partial' && ` Linhas confirmadas: ${result.savedLines.join(', ') || 'nenhuma'}. Revalide o mesmo arquivo para continuar.`}</p>}
      {preview && <div className="space-y-3"><h4 className="font-bold">Prévia da importação</h4><p className="text-sm">{preview.plan.rows.filter(r => r.action === 'create').length} a criar • {preview.plan.rows.filter(r => r.action === 'update').length} a atualizar • {preview.plan.errors.length} erro(s)</p>
        {preview.plan.errors.length > 0 && <ul role="alert" className="list-disc pl-6 text-sm text-red-800">{preview.plan.errors.map((e, i) => <li key={i}>Linha {e.line}: {e.message}</li>)}</ul>}
        <div className="max-h-80 overflow-y-auto">{preview.plan.rows.map(row => <details key={row.line} className="rounded-xl border p-3 text-sm"><summary>Linha {row.line}: {row.name} • {row.action}</summary>{row.quotes?.map(quote => <p key={quote.market_id} className="break-words text-xs">Mercado {quote.market_id}: R$ {Number(quote.price).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} • SKU {quote.product_sku || '(vazio)'} • estoque {quote.in_stock === false ? 'nao' : 'sim'} • {quote.last_updated}{quote.product_store_url && ` • ${quote.product_store_url}`}</p>)}{row.changes.filter(field => field !== 'referencias_precos').map(field => <p key={field} className="break-words text-xs">{field}: {String(row.before?.[field] ?? '(vazio)')} → {String(row.payload[field] ?? '(vazio)')}</p>)}</details>)}</div>
        <button className={button} disabled={busy || disabled || !!preview.plan.errors.length || !preview.plan.rows.some(r => r.action !== 'unchanged')} onClick={() => void run('apply')}>Confirmar importação revisada</button>
      </div>}
    </div>
  </details>
}
