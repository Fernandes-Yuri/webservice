'use client'
import { useCallback, useEffect, useRef, useState } from 'react'

type Source = { title: string; url: string }
type Article = { title: string; slug: string; description: string; category: string; kind: 'Article' | 'NewsArticle'; body: string; author_name: string; author_bio: string; reviewer_name: string; reviewer_credentials: string; cover_url: string; cover_alt: string; cover_credit: string; sources: Source[]; reviewed: boolean }
type Entry = { id: string; draft: Article; published: Article | null; version: number; state: string; updated_at: string }
type Session = { can_write: boolean; can_publish: boolean; manage_members: boolean; categories: string[]; limits: { title: number; description: number; body: number } }
const blank = (): Article => ({ title: '', slug: '', description: '', category: '', kind: 'Article', body: '', author_name: '', author_bio: '', reviewer_name: '', reviewer_credentials: '', cover_url: '', cover_alt: '', cover_credit: '', sources: [], reviewed: false })
async function api<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = sessionStorage.getItem('braga_admin_token') || ''
  const res = await fetch('/api/admin/editorial/' + path, { method, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Não foi possível concluir a operação.')
  return data
}
const fieldClass = 'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900'
const buttonClass = 'rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50'
export default function EditorialManager() {
  const [session, setSession] = useState<Session | null>(null)
  const [items, setItems] = useState<Entry[]>([])
  const [id, setId] = useState('')
  const [version, setVersion] = useState(0)
  const [article, setArticle] = useState<Article>(blank)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [members, setMembers] = useState<{ email: string; role: string; enabled: boolean }[]>([])
  const [memberEmail, setMemberEmail] = useState('')
  const [memberRole, setMemberRole] = useState('writer')
  const [memberEnabled, setMemberEnabled] = useState(true)
  const bodyRef = useRef<HTMLTextAreaElement>(null)
  const load = useCallback(async () => {
    const data = await api<Session>('session'); setSession(data)
    if (data.can_write) setItems((await api<{ items: Entry[] }>('articles')).items)
    if (data.manage_members) setMembers((await api<{ items: typeof members }>('members')).items)
  }, [])
  useEffect(() => { Promise.resolve().then(load).catch(e => setMessage(e.message)) }, [load])
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function change<K extends keyof Article>(key: K, value: Article[K]) { setArticle(a => ({ ...a, [key]: value, ...(key !== 'reviewed' ? { reviewed: false } : {}) })); setDirty(true) }
  function select(entry?: Entry) {
    if (dirty && !window.confirm('Há alterações não salvas. Deseja descartá-las?')) return
    setId(entry?.id || crypto.randomUUID()); setVersion(entry?.version || 0)
    setArticle(entry?.draft || { ...blank(), category: session?.categories[0] || '' }); setDirty(false); setPreview(false); setMessage('')
  }
  async function save() {
    const saved = await api<Entry>('articles/' + id, 'PUT', { article, version }); setVersion(saved.version); setArticle(saved.draft); setDirty(false)
    await load(); return saved
  }
  async function action(task: () => Promise<void>) { setBusy(true); setMessage(''); try { await task() } catch (e) { setMessage(e instanceof Error ? e.message : 'Falha na operação.') } finally { setBusy(false) } }
  async function publish(transition: 'publish' | 'archive') {
    if (transition === 'publish' && !window.confirm('Publicar esta versão para todos os visitantes?')) return
    const saved = dirty || version === 0 ? await save() : { version }
    const updated = await api<Entry>('articles/' + id, 'POST', { action: transition, version: saved.version })
    setVersion(updated.version); await load(); setMessage(transition === 'publish' ? 'Publicado. O site e o sitemap refletem a atualização em até 1 minuto.' : 'Artigo retirado do site público.')
  }
  async function upload(file?: File) {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2097152) throw new Error('Escolha PNG, JPEG ou WebP de até 2 MB.')
    if (!version) throw new Error('Salve o rascunho antes de enviar a capa.')
    const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(',')[1]); reader.onerror = reject; reader.readAsDataURL(file) })
    const uploaded = await api<{ url: string }>('articles/' + id + '/media', 'POST', { content_type: file.type, data })
    change('cover_url', uploaded.url); setMessage('Capa enviada. Informe descrição e crédito e salve o rascunho. A imagem fica pública ao publicar o artigo.')
  }
  function insert(prefix: string) {
    const el = bodyRef.current; if (!el) return
    const start = el.selectionStart; change('body', article.body.slice(0, start) + '\n\n' + prefix + article.body.slice(start)); el.focus()
  }
  const textField = (key: keyof Article, label: string, max?: number) => <label className="block text-sm font-medium">{label}<input className={fieldClass} value={String(article[key])} maxLength={max} onChange={e => change(key, e.target.value as never)} /></label>
  return <div className="mx-auto w-full max-w-7xl p-4 md:p-8">
    <header className="mb-6"><p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">Braga Saúde · Clínicas</p><h1 className="mt-2 text-3xl font-bold">Notícias e artigos</h1><p className="mt-2 text-sm text-slate-600">Escreva, revise e publique. A autorização e a publicação são verificadas pelo serviço editorial.</p></header>
    {message && <p role="status" className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">{message}</p>}
    {!session && <p>Verificando autorização editorial…</p>}
    {session && !session.can_write && <p className="rounded-xl bg-white p-5">Sua conta ainda não tem acesso editorial. Solicite autorização ao responsável pela marca.</p>}
    {session?.can_write && <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="rounded-xl border border-slate-200 bg-white p-4"><button type="button" className={buttonClass + ' w-full bg-emerald-700 text-white'} onClick={() => select()}>Novo conteúdo</button><ul className="mt-4 space-y-2">{items.map(item => <li key={item.id}><button type="button" onClick={() => select(item)} className={'w-full rounded-lg p-3 text-left text-sm ' + (id === item.id ? 'bg-emerald-50' : 'hover:bg-slate-50')}><strong className="block">{item.draft.title}</strong><small>{item.state === 'published' ? 'No ar' : item.state === 'archived' ? 'Retirado' : 'Rascunho'}{item.published && JSON.stringify(item.published) !== JSON.stringify(item.draft) ? ' · edição pendente' : ''}</small></button></li>)}</ul></aside>
      {!id ? <p className="p-6 text-slate-600">Selecione um conteúdo ou comece um novo rascunho.</p> : <section className="min-w-0 space-y-5 rounded-xl border border-slate-200 bg-white p-4 md:p-6" aria-label="Editor de publicação">
        <div className="flex flex-wrap gap-2"><button disabled={busy} type="button" className={buttonClass} onClick={() => action(async () => { await save(); setMessage('Rascunho salvo. A versão pública permanece igual até publicar.') })}>Salvar rascunho{dirty ? ' *' : ''}</button><button type="button" className={buttonClass} onClick={() => setPreview(!preview)}>{preview ? 'Voltar ao editor' : 'Pré-visualizar'}</button>{session.can_publish && <><button disabled={busy} type="button" className={buttonClass + ' bg-emerald-700 text-white'} onClick={() => action(() => publish('publish'))}>Publicar versão</button><button disabled={busy || version === 0} type="button" className={buttonClass} onClick={() => { if (window.confirm('Retirar o artigo do site público?')) action(() => publish('archive')) }}>Retirar do ar</button></>}</div>
        {preview ? <article className="max-w-3xl break-words"><p className="text-xs uppercase text-emerald-700">Prévia do rascunho · {article.category}</p><h2 className="my-4 text-3xl font-bold">{article.title}</h2><p>{article.description}</p><p className="my-4 text-sm text-slate-500">Por {article.author_name}</p>{article.cover_url && <p className="rounded bg-slate-50 p-3 text-xs">Capa: {article.cover_alt || 'Descrição pendente'} · {article.cover_credit || 'Crédito pendente'}</p>}{article.body.split(/\n\s*\n/).map((block, i) => block.startsWith('## ') ? <h3 key={i} className="my-5 text-xl font-bold">{block.slice(3)}</h3> : block.startsWith('### ') ? <h4 key={i} className="my-4 font-bold">{block.slice(4)}</h4> : block.split('\n').every(line => line.startsWith('- ')) ? <ul className="my-4 list-disc pl-6" key={i}>{block.split('\n').map((line, j) => <li key={j}>{line.slice(2)}</li>)}</ul> : <p key={i} className="my-4 whitespace-pre-line leading-8">{block}</p>)}<h3 className="mt-6 font-bold">Fontes</h3><ul>{article.sources.map((s, i) => <li key={i}>{s.title} · {s.url}</li>)}</ul></article> : <>
          {textField('title', 'Título', session.limits.title)}
          {textField('slug', 'Endereço do artigo (ex.: como-buscar-apoio)', 120)}<p className="-mt-3 break-all text-xs text-slate-500">https://clinicas.bragasaude.online/noticias/{article.slug || 'endereco-do-artigo'} · O endereço fica fixo após a primeira publicação.</p>
          <label className="block text-sm font-medium">Resumo para a página e os buscadores<textarea className={fieldClass} rows={3} value={article.description} maxLength={session.limits.description} onChange={e => change('description', e.target.value)} /><small>{article.description.length}/{session.limits.description}</small></label>
          <div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Categoria<select className={fieldClass} value={article.category} onChange={e => change('category', e.target.value)}>{session.categories.map(c => <option key={c}>{c}</option>)}</select></label><label className="text-sm font-medium">Formato<select className={fieldClass} value={article.kind} onChange={e => change('kind', e.target.value as Article['kind'])}><option value="Article">Artigo informativo</option><option value="NewsArticle">Notícia</option></select></label></div>
          <div><div className="mb-2 flex flex-wrap gap-2"><button type="button" className={buttonClass} onClick={() => insert('## ')}>Subtítulo</button><button type="button" className={buttonClass} onClick={() => insert('- ')}>Lista</button></div><label className="block text-sm font-medium">Conteúdo<textarea ref={bodyRef} className={fieldClass + ' min-h-80'} value={article.body} maxLength={session.limits.body} onChange={e => change('body', e.target.value)} /><small>Separe parágrafos com uma linha vazia. Use ## para subtítulos, ### para seções menores e - para itens de lista. HTML não é executado.</small></label></div>
          <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4"><legend className="px-2 font-semibold">Capa e crédito</legend>{textField('cover_url', 'URL pública HTTPS da imagem (opcional)', 2048)}<label className="block text-sm">Ou envie uma capa PNG, JPEG ou WebP (até 2 MB)<input type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block max-w-full text-xs" disabled={busy || !version} onChange={e => { const file = e.target.files?.[0]; action(() => upload(file)); e.target.value = '' }} /><small>Salve o rascunho antes de enviar um arquivo.</small></label>{textField('cover_alt', 'Descrição da imagem para acessibilidade', 250)}{textField('cover_credit', 'Crédito e origem da imagem', 250)}</fieldset>
          <fieldset className="space-y-4 rounded-lg border border-slate-200 p-4"><legend className="px-2 font-semibold">Autoria e revisão</legend>{textField('author_name', 'Nome público de quem escreveu', 120)}{textField('author_bio', 'Breve apresentação de quem escreveu', 600)}{textField('reviewer_name', 'Responsável pela revisão técnica (se houver)', 120)}{textField('reviewer_credentials', 'Credenciais verificadas da revisão técnica (se houver)', 200)}</fieldset>
          <fieldset className="space-y-3 rounded-lg border border-slate-200 p-4"><legend className="px-2 font-semibold">Fontes e referências</legend>{article.sources.map((s, i) => <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]" key={i}><label className="text-xs">Nome da fonte<input className={fieldClass} value={s.title} onChange={e => change('sources', article.sources.map((item, j) => i === j ? { ...item, title: e.target.value } : item))} /></label><label className="text-xs">Link HTTPS<input type="url" className={fieldClass} value={s.url} onChange={e => change('sources', article.sources.map((item, j) => i === j ? { ...item, url: e.target.value } : item))} /></label><button type="button" className={buttonClass} onClick={() => change('sources', article.sources.filter((_, j) => i !== j))}>Remover</button></div>)}<button type="button" className={buttonClass} onClick={() => change('sources', [...article.sources, { title: '', url: '' }])}>Adicionar fonte</button></fieldset>
          <label className="flex items-start gap-3 rounded-lg bg-emerald-50 p-4 text-sm"><input type="checkbox" checked={article.reviewed} onChange={e => change('reviewed', e.target.checked)} className="mt-1" /><span>Revisei as informações, as fontes, a autoria e os direitos da imagem. O texto não expõe dados pessoais, não promete resultados e não substitui avaliação profissional.</span></label>
        </>}
      </section>}
    </div>}
    {session?.manage_members && <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5"><h2 className="text-xl font-bold">Acessos editoriais</h2><p className="my-3 text-sm text-slate-600">Novas contas cadastradas com o TOTP mestre recebem autorização de publicação. Aqui você pode limitar ou revogar esse acesso.</p><div className="flex flex-wrap items-end gap-3"><label className="text-sm">E-mail cadastrado<input type="email" className={fieldClass} value={memberEmail} onChange={e => setMemberEmail(e.target.value)} /></label><label className="text-sm">Permissão<select className={fieldClass} value={memberRole} onChange={e => setMemberRole(e.target.value)}><option value="writer">Redação (rascunhos próprios)</option><option value="publisher">Publicação e revisão</option></select></label><label className="flex gap-2 text-sm"><input type="checkbox" checked={memberEnabled} onChange={e => setMemberEnabled(e.target.checked)} />Ativo</label><button type="button" className={buttonClass} disabled={busy} onClick={() => action(async () => { await api('members', 'PUT', { email: memberEmail, role: memberRole, enabled: memberEnabled }); await load(); setMessage('Permissão atualizada.') })}>Salvar acesso</button></div><ul className="mt-4 space-y-2 text-sm">{members.map(m => <li key={m.email}><button className="text-left underline" onClick={() => { setMemberEmail(m.email); setMemberRole(m.role); setMemberEnabled(m.enabled) }}>{m.email} · {m.role === 'publisher' ? 'Publicação' : 'Redação'} · {m.enabled ? 'Ativo' : 'Revogado'}</button></li>)}</ul></section>}
  </div>
}
