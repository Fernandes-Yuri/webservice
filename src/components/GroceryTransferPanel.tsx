'use client'

import { useState } from 'react'
import { columnsFor, exportCatalog, exportCatalogForCompletion, exportOffers, writeCsv, TRANSFER_BYTES, TRANSFER_LIMIT, type TransferKind, type TransferPlan } from '@/lib/grocery-transfer'
import type { RetailSnapshot } from '@/lib/grocery-retail'
import type { EditionSnapshot } from '@/lib/grocery-editorial'
import { collectorKit, collectorScript } from '@/lib/grocery-collector'
import { editorialRequest } from '@/lib/grocery-editorial-client'

const button = 'inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-50'
const input = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950'
const actionLabels = { create: 'Criar', update: 'Atualizar', unchanged: 'Sem alteração' }
const fieldLabels: Record<string, string> = { id:'Identificador', name:'Nome', category:'Categoria', image_url:'Imagem', package_display:'Embalagem (derivada)', package_net_value:'Conteúdo', package_unit:'Unidade', nutrition_facts:'Nutrientes da embalagem', linked_ingredient_slug:'Ingrediente', active:'Ativo', price:'Preço', product_store_url:'URL de compra', researched_at:'Data da pesquisa', confirmed:'Conferido', conditions:'Condições', minimum_quantity:'Quantidade mínima', membership_required:'Clube', card_id:'Produto', market_id:'Mercado' }
type Result = { status: 'complete' | 'partial'; savedLines: number[]; failedLine?: number; message: string }
type Preview = { plan: TransferPlan; digest: string; edition?: EditionSnapshot; result?: Result }
function download(name: string, content: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a'); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url)
}
export default function GroceryTransferPanel({ catalog, edition, disabled, onApplied }: {
  catalog: RetailSnapshot; edition: EditionSnapshot | null; disabled: boolean; onApplied: (edition?: EditionSnapshot) => Promise<void>
}) {
  const [kind, setKind] = useState<TransferKind>('catalog')
  const [csv, setCsv] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [reference, setReference] = useState(false)
  function changeCsv(value: string) { setCsv(value); setPreview(null); setResult(null); setError('') }
  async function run(action: 'preview' | 'apply') {
    setBusy(true); setError('')
    try {
      const data = await editorialRequest<Preview>('/api/admin/grocery-transfer', 'POST', { action, kind, csv, editionId: kind === 'offers' ? edition?.edition.id : undefined, digest: action === 'apply' ? preview?.digest : undefined })
      if (action === 'preview') { setPreview(data); setResult(null) }
      else { setPreview(null); setResult(data.result || null); await onApplied(data.edition || undefined) }
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha na transferência.'); if (action === 'apply') setPreview(null) }
    finally { setBusy(false) }
  }
  return <details className="rounded-2xl border border-slate-200 bg-white p-4">
    <summary className="cursor-pointer font-bold">Importar e exportar CSV</summary>
    <div className="mt-4 space-y-4">
      <p className="text-sm text-slate-600">Dois modelos: catálogo de produtos e ofertas da edição. Use CSV UTF-8 separado por ponto e vírgula, até {TRANSFER_LIMIT} linhas e 1 MiB. Valores decimais aceitam vírgula ou ponto, sem separador de milhar.</p>
      <label className="block text-sm font-semibold">Modelo CSV<select aria-label="Modelo CSV" className={input + ' mt-1'} disabled={busy} value={kind} onChange={e => { setKind(e.target.value as TransferKind); changeCsv('') }}><option value="catalog">Catálogo de produtos e embalagens</option><option value="offers">Ofertas da edição selecionada</option></select></label>
      <div className="flex flex-wrap gap-2"><button className={button} disabled={busy} onClick={() => download(kind === 'catalog' ? 'modelo-catalogo.csv' : 'modelo-ofertas.csv', writeCsv(columnsFor(kind), []))}>Baixar modelo vazio</button><button className={button} disabled={busy || disabled || kind === 'offers' && !edition} onClick={() => download(kind === 'catalog' ? 'catalogo-produtos.csv' : `ofertas-${edition!.edition.id}.csv`, kind === 'catalog' ? exportCatalog(catalog.cards) : exportOffers(edition!))}>Exportar dados atuais</button>{kind === 'catalog' && <button className={button} disabled={busy || disabled} onClick={() => download('alimentos-para-preencher.csv', exportCatalogForCompletion(catalog.cards, catalog.ingredients))}>Exportar lista para preencher</button>}<button className={button} onClick={() => setReference(!reference)} aria-expanded={reference}>Consultar identificadores e colunas</button></div>
      {kind === 'catalog' && <p className="text-xs text-slate-500">A lista inclui produtos existentes e alimentos da despensa que ainda não têm embalagem/produto. Nome, ingrediente e ID vêm preenchidos; complete os demais campos. O ID permite importar cada alimento no registro correto.</p>}
      <details className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
        <summary className="cursor-pointer text-sm font-bold">Coleta supervisionada no Firefox</summary>
        <div className="mt-3 space-y-3 text-sm"><p>Baixe os identificadores e o gerador para o script de pesquisa. O gerador monta os CSVs de ofertas e imagens, preservando a ficha nutricional já cadastrada. Ele não navega nem extrai dados da página sozinho.</p>
          <div className="flex flex-wrap gap-2"><button className={button} disabled={busy || disabled || !edition} onClick={() => download('kit-coleta-' + edition!.edition.id + '.json', JSON.stringify(collectorKit(catalog, edition!), null, 2), 'application/json')}>Baixar kit de coleta JSON</button><button className={button} disabled={busy || disabled || !edition} onClick={() => download('gerador-coleta-' + edition!.edition.id + '.js', collectorScript(catalog, edition!), 'text/javascript;charset=utf-8')}>Baixar gerador para Firefox</button></div>
          {!edition && <p>Selecione uma edição acima para gerar o kit com os identificadores corretos.</p>}
          <ol className="list-decimal space-y-1 pl-5"><li>Execute o conteúdo do gerador no console da página do mercado ou incorpore-o ao seu coletor.</li><li>Escolha o mercado com <code>BragaColeta.mercado(&apos;mercado_id&apos;)</code>. Os IDs estão em <code>BragaColeta.kit</code>.</li><li>O coletor registra os valores observados no exemplo abaixo. Use o preço da embalagem, informe condições de clube/atacado e o conteúdo real da embalagem; a de 5 kg será rejeitada para o produto de 1 kg.</li><li>Use <code>BragaColeta.baixar()</code> e importe os CSVs no modelo correspondente. Todas as ofertas entram a conferir.</li></ol>
          <pre className="overflow-x-auto rounded-lg bg-white p-3 text-xs">{`BragaColeta.registrar({
  produto_id: 'ID_DO_PRODUTO',
  url_compra: location.href,
  preco: 'R$ 4,29',
  conteudo_embalagem: 1000,
  unidade_embalagem: 'g'
});
BragaColeta.imagem('ID_DO_PRODUTO', 'https://.../foto.jpg');
BragaColeta.baixar();`}</pre>
          <p className="text-xs text-slate-600">A coleta fica no armazenamento local de cada site e edição, inclusive após recarregar a página. Em outro domínio, baixe e importe o lote daquele mercado separadamente. Não há envio automático ao portal. Itens ainda sem produto/embalagem e dados nutricionais precisam ter o cadastro completado antes da coleta de ofertas.</p>
        </div>
      </details>
      {kind === 'offers' && <p className="text-sm text-emerald-800">{edition ? `Edição: ${edition.edition.title} • semana_id: ${edition.edition.id}` : 'Selecione ou crie uma edição acima para importar e exportar ofertas.'}</p>}
      {reference && <div className="space-y-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
        <p><b>Catálogo (modelo 2):</b> versao_modelo=2; produto_id estável; ingrediente_slug opcional; nome; categoria; imagem_url HTTPS; embalagem (derivada, não editar); conteudo_embalagem; unidade_embalagem (g/ml/un); nutrientes_json com a lista completa de nutrientes da embalagem inteira, por exemplo <code>[&#123;&quot;key&quot;:&quot;sodium&quot;,&quot;label&quot;:&quot;Sódio&quot;,&quot;unit&quot;:&quot;mg&quot;,&quot;value&quot;:120&#125;]</code>; ativo (sim/nao). O conteúdo e a unidade são a fonte única do peso/volume/contagem. O JSON preserva os nutrientes padrão e os personalizados, incluindo nome, unidade e valor. Preços não fazem parte do catálogo: use o CSV de ofertas.</p>
        <p><b>Ofertas:</b> versao_modelo=1; semana_id; produto_id; mercado_id cadastrado e ativo; url_compra; preco; pesquisado_em em ISO com fuso (ex.: 2026-10-16T12:00:00-03:00); confirmado (sim/nao); condicoes; quantidade_minima inteira (padrão 1); exige_clube (sim/nao, padrão nao).</p>
        <p>Todos os cabeçalhos do modelo devem estar presentes. Campos vazios preservam o valor existente; use [] em nutrientes_json para remover todos os nutrientes. Novos produtos precisam de conteúdo e nutrientes_json; ingrediente_slug é opcional. Para renomear um alimento vinculado, altere nome mantendo produto_id e ingrediente_slug: o nome do ingrediente e das outras embalagens vinculadas será sincronizado. Novas ofertas precisam de link, preço, data e confirmação explícita. Uma linha inválida impede iniciar a gravação do lote. Cada produto tem uma embalagem fixa; 5 kg não substitui 1 kg.</p>
        <div className="max-h-52 overflow-y-auto"><p className="font-bold">Produtos cadastrados</p>{catalog.cards.map(c => <p key={c.id} className="break-all">{c.id} — {c.name} ({c.package_display})</p>)}<p className="mt-2 font-bold">Ingredientes</p>{catalog.ingredients.map(i => <p key={i.slug}>{i.slug} — {i.name} ({i.unit})</p>)}<p className="mt-2 font-bold">Supermercados</p>{catalog.markets.map(m => <p key={m.id}>{m.id} — {m.name}{!m.active ? ' (inativo)' : ''}</p>)}</div>
      </div>}
      <fieldset disabled={busy} className="space-y-3">
        <label className="block text-sm font-semibold">Arquivo CSV<input aria-label="Arquivo CSV" className="mt-1 block w-full text-sm" type="file" accept=".csv,text/csv" onChange={async e => {
          const file = e.target.files?.[0]; if (!file) return
          changeCsv('')
          if (file.size > TRANSFER_BYTES) { setError('O arquivo deve ter no máximo 1 MiB.'); return }
          try { changeCsv(new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())) } catch { setError('Não foi possível ler o arquivo. Salve como CSV UTF-8.') }
        }} /></label>
        <label className="block text-sm font-semibold">Conteúdo CSV<textarea aria-label="Conteúdo CSV" className={input + ' mt-1 min-h-40 font-mono text-xs'} value={csv} onChange={e => changeCsv(e.target.value)} placeholder={columnsFor(kind).join(';')} /></label>
      </fieldset>
      <button className={button} disabled={busy || disabled || !csv.trim() || kind === 'offers' && !edition} onClick={() => void run('preview')}>{busy ? 'Processando...' : 'Validar e visualizar prévia'}</button>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {result && <div role="status" className={`rounded-xl p-3 text-sm ${result.status === 'complete' ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}><p>{result.message}</p>{result.status === 'partial' && <p>Linhas com salvamento confirmado: {result.savedLines.join(', ') || 'nenhuma'}. Revalide o mesmo arquivo; linhas já iguais serão mantidas.</p>}</div>}
      {preview && <div className="space-y-3"><h4 className="font-bold">Prévia da importação</h4><p className="text-sm">{preview.plan.rows.filter(r => r.action === 'create').length} a criar • {preview.plan.rows.filter(r => r.action === 'update').length} a atualizar • {preview.plan.rows.filter(r => r.action === 'unchanged').length} sem alteração • {preview.plan.errors.length} erro(s)</p>
        {preview.plan.errors.length > 0 && <ul role="alert" className="max-h-56 list-disc overflow-y-auto rounded-xl bg-red-50 p-4 pl-8 text-sm text-red-800">{preview.plan.errors.map((e, index) => <li key={index}>Linha {e.line}: {e.message}</li>)}</ul>}
        <div className="max-h-96 space-y-2 overflow-y-auto">{preview.plan.rows.map(row => <details key={row.line} className="rounded-xl border border-slate-200 p-3 text-sm"><summary className="cursor-pointer">Linha {row.line}: {row.name} • <b>{actionLabels[row.action]}</b></summary><dl className="mt-2 space-y-2 break-words text-xs">{row.changes.map(field => <div key={field}><dt className="font-semibold">{fieldLabels[field] || field}</dt><dd>{row.before ? `${String(row.before[field] ?? '(vazio)')} → ` : ''}{String(row.payload[field] ?? '(vazio)')}</dd></div>)}</dl></details>)}</div>
        <p className="text-xs text-slate-500">A gravação ocorre linha a linha. Em caso de falha, o portal informa as linhas confirmadas para você revalidar e continuar. Não exclui produtos nem publica packs automaticamente.</p>
        <button className={button + ' bg-emerald-700 text-white hover:bg-emerald-800'} disabled={busy || disabled || !!preview.plan.errors.length || !preview.plan.rows.some(r => r.action !== 'unchanged')} onClick={() => void run('apply')}>Confirmar importação revisada</button>
      </div>}
    </div>
  </details>
}
