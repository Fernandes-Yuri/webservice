'use client'

import { useRef, useState } from 'react'
import { editorialRequest } from '@/lib/grocery-editorial-client'
import type { NutritionCandidate } from '@/lib/grocery-nutrition-reference'
import type { NutritionFact } from '@/lib/grocery-retail'

const button = 'inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-300 px-3 py-2 text-sm font-semibold hover:bg-emerald-100 disabled:opacity-50'
const format = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export default function GroceryNutritionAssistant({ name, amount, unit, disabled, onApply }: {
  name: string; amount: number; unit: string; disabled: boolean; onApply: (facts: NutritionFact[]) => void
}) {
  const [result, setResult] = useState<{ key: string; base: string; candidates: NutritionCandidate[] } | null>(null)
  const [selected, setSelected] = useState('')
  const [grams, setGrams] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [applied, setApplied] = useState(false)
  const revision = useRef(0)
  const base = JSON.stringify([name.trim(), amount, unit])
  const key = JSON.stringify([base, grams])
  const visible = result?.base === base ? result : null
  const candidate = visible?.candidates.find(c => c.id === selected) || visible?.candidates[0]
  const current = visible?.key === key
  async function search() {
    const version = ++revision.current
    setLoading(true); setError(''); setApplied(false)
    try {
      const query = new URLSearchParams({ q: name.trim(), amount: String(amount), unit, ...(grams ? { total_grams: grams } : {}) })
      const data = await editorialRequest<{ candidates: NutritionCandidate[] }>('/api/admin/grocery-nutrition-suggestions?' + query.toString())
      if (version !== revision.current) return
      setResult({ key, base, candidates: data.candidates }); setSelected(data.candidates[0]?.id || '')
    } catch (e) { if (version === revision.current) { setError(e instanceof Error ? e.message : 'Não foi possível buscar a composição.'); setResult(null) } }
    finally { if (version === revision.current) setLoading(false) }
  }
  return <section className="mb-4 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4" aria-label="Sugestão de composição nutricional">
    <div><h5 className="font-bold">Preencher pela tabela de composição</h5><p className="mt-1 text-sm text-slate-700">Busque o alimento, confira a referência e use os valores médios calculados para a embalagem. Você pode ajustar pelo rótulo depois.</p></div>
    <button type="button" disabled={disabled || loading || name.trim().length < 2 || !Number.isFinite(amount) || amount <= 0} className={button} onClick={() => void search()}>{loading ? 'Buscando composição...' : 'Sugerir nutrientes'}</button>
    {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    {visible && !visible.candidates.length && <p className="text-sm">Não encontramos uma referência para este alimento no estado vendido. Preparações culinárias e receitas com ingredientes adicionados não são usadas como substitutas. Preencha os nutrientes pelo rótulo da embalagem.</p>}
    {candidate && !applied && <div className="space-y-3">
      <label className="block text-sm font-semibold">Alimento da tabela<select className="mt-1 w-full rounded-lg border border-slate-300 bg-white p-2" value={candidate.id} disabled={disabled || loading} onChange={e => { setSelected(e.target.value) }}>{visible!.candidates.map(c => <option key={c.id} value={c.id}>{c.name} • {c.id}</option>)}</select></label>
      <p className="text-xs text-slate-600">Confira se a referência corresponde ao produto comprado, antes do preparo e sem ingredientes acrescentados. Fonte: <a className="underline" href={candidate.source_url} target="_blank" rel="noopener noreferrer">{candidate.source_name}</a> • {candidate.source_version} • composição por 100 g da parte comestível.</p>
      {(candidate.conversion.requires_weight || grams) && <div className="space-y-2 rounded-lg bg-white p-3"><p className="text-sm">Esta referência precisa do peso comestível total. Volume e número de unidades não determinam o peso sozinhos.</p><label className="block text-sm font-semibold">Peso comestível total da embalagem (g)<input type="number" min="0.01" step="any" className="ml-2 rounded-lg border p-2" value={grams} onChange={e => { setGrams(e.target.value) }} /></label><button type="button" className={button} disabled={loading || disabled || !grams || Number(grams) <= 0} onClick={() => void search()}>Recalcular com este peso</button></div>}
      {current && !candidate.conversion.requires_weight && <>
        <p className="text-sm font-semibold">Embalagem: {format(amount)} {unit} • peso usado no cálculo: {format(candidate.conversion.total_grams!)} g.</p>
        {candidate.conversion.density_g_per_ml !== null && <p className="text-xs text-amber-950">Conversão aproximada: densidade de {format(candidate.conversion.density_g_per_ml)} g/ml. <a className="underline" href={candidate.conversion.density_url!} target="_blank" rel="noopener noreferrer">Referência da densidade</a>. O resultado pode variar conforme o produto.</p>}
        <div className="max-h-64 overflow-auto rounded-lg bg-white p-3"><table className="w-full text-left text-sm"><thead><tr><th>Nutriente</th><th>Na embalagem</th></tr></thead><tbody>{candidate.nutrition_facts.map(f => <tr key={f.key}><td>{f.label}</td><td>{format(Number(f.value))} {f.unit}</td></tr>)}</tbody></table></div>
        {candidate.unavailable_nutrients.length > 0 && <details className="text-xs text-slate-600"><summary>Dados ausentes, não aplicáveis ou em traços ({candidate.unavailable_nutrients.length})</summary><p className="mt-1">Esses dados não serão convertidos em zero.</p>{candidate.unavailable_nutrients.map(n => <p key={n.key}>{n.label}: {n.status === 'trace' ? 'traços' : n.status === 'not_applicable' ? 'não aplicável na tabela' : 'não informado'}</p>)}</details>}

        <button type="button" className={button + ' bg-white'} disabled={disabled || !candidate.nutrition_facts.length} onClick={() => {
          onApply(candidate.nutrition_facts.map(f => ({ ...f, reference: f.reference ? { ...f.reference, query_name: name.trim(), reviewed_at: new Date().toISOString() } : undefined })))
          setApplied(true)
        }}>Conferi, usar estes valores</button>
      </>}
      {!current && !candidate.conversion.requires_weight && <p className="text-sm text-amber-900">O peso informado mudou. Recalcule antes de usar.</p>}
    </div>}
    {applied && visible && <p role="status" className="text-sm text-emerald-900">Valores preenchidos pela {candidate?.source_name}. Revise ou ajuste abaixo e clique em Salvar alimento para concluir.</p>}
  </section>
}
