'use client'

import { useState } from 'react'
import { columnsFor, exportCatalog, exportCatalogForCompletion, writeCsv, TRANSFER_BYTES, type TransferPlan } from '@/lib/grocery-transfer'
import type { RetailSnapshot } from '@/lib/grocery-retail'
import { editorialRequest } from '@/lib/grocery-editorial-client'

const button = 'inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50'
type Result = { status: 'complete' | 'partial'; savedLines: number[]; message: string }
type Preview = { plan: TransferPlan; digest: string; result?: Result }
function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8' }))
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
      <p className="text-sm text-slate-600">Importe alimentos, embalagens e nutrientes em CSV UTF-8 separado por ponto e vírgula. Imagens são opcionais. Registre preços observados com mercado de origem e data no cadastro de cada produto.</p>
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={busy} onClick={() => download('modelo-catalogo.csv', writeCsv(columnsFor('catalog'), []))}>Baixar modelo vazio</button>
        <button className={button} disabled={busy || disabled} onClick={() => download('catalogo-produtos.csv', exportCatalog(catalog.cards))}>Exportar catálogo</button>
        <button className={button} disabled={busy || disabled} onClick={() => download('alimentos-para-preencher.csv', exportCatalogForCompletion(catalog.cards, catalog.ingredients))}>Exportar lista para preencher</button>
      </div>
      <p className="text-xs text-slate-500">Mantenha produto_id e ingrediente_slug para atualizar registros existentes. Células vazias preservam valores cadastrados. Novas embalagens precisam de conteúdo, unidade e nutrientes_json. Preços de edições semanais não são importados.</p>
      <fieldset disabled={busy} className="space-y-3">
        <label className="block text-sm font-semibold">Arquivo CSV<input aria-label="Arquivo CSV" className="mt-1 block w-full" type="file" accept=".csv,text/csv" onChange={async e => {
          const file = e.target.files?.[0]; if (!file) return
          changeCsv('')
          if (file.size > TRANSFER_BYTES) { setError('O arquivo deve ter no máximo 1 MiB.'); return }
          try { changeCsv(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())) } catch { setError('Salve o arquivo como CSV UTF-8.') }
        }} /></label>
        <label className="block text-sm font-semibold">Conteúdo CSV<textarea aria-label="Conteúdo CSV" className="mt-1 min-h-40 w-full rounded-xl border border-slate-300 p-3 font-mono text-xs" value={csv} onChange={e => changeCsv(e.target.value)} placeholder={columnsFor('catalog').join(';')} /></label>
      </fieldset>
      <button className={button} disabled={busy || disabled || !csv.trim()} onClick={() => void run('preview')}>{busy ? 'Processando...' : 'Validar e visualizar prévia'}</button>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {result && <p role="status" className="rounded-xl bg-emerald-50 p-3 text-sm">{result.message}{result.status === 'partial' && ` Linhas confirmadas: ${result.savedLines.join(', ') || 'nenhuma'}. Revalide o mesmo arquivo para continuar.`}</p>}
      {preview && <div className="space-y-3"><h4 className="font-bold">Prévia da importação</h4><p className="text-sm">{preview.plan.rows.filter(r => r.action === 'create').length} a criar • {preview.plan.rows.filter(r => r.action === 'update').length} a atualizar • {preview.plan.errors.length} erro(s)</p>
        {preview.plan.errors.length > 0 && <ul role="alert" className="list-disc pl-6 text-sm text-red-800">{preview.plan.errors.map((e, i) => <li key={i}>Linha {e.line}: {e.message}</li>)}</ul>}
        <div className="max-h-80 overflow-y-auto">{preview.plan.rows.map(row => <details key={row.line} className="rounded-xl border p-3 text-sm"><summary>Linha {row.line}: {row.name} • {row.action}</summary>{row.changes.map(field => <p key={field} className="break-words text-xs">{field}: {String(row.before?.[field] ?? '(vazio)')} → {String(row.payload[field] ?? '(vazio)')}</p>)}</details>)}</div>
        <button className={button} disabled={busy || disabled || !!preview.plan.errors.length || !preview.plan.rows.some(r => r.action !== 'unchanged')} onClick={() => void run('apply')}>Confirmar importação revisada</button>
      </div>}
    </div>
  </details>
}
