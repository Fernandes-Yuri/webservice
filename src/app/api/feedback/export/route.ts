import { NextResponse } from 'next/server'
import { readFeedbacks, type FeedbackRecord } from '@/lib/feedback'
import { verifyAdminSessionToken } from '@/lib/adminAuth'
import { getErrorMessage } from '@/lib/api-utils'
import { checkRateLimit, getClientIp } from '@/lib/rate-limiter'
import { isIpBlocked, recordHit } from '@/lib/security'

/**
 * GET /api/feedback/export?format=csv|json|ai_prompt
 * Exporta feedbacks em múltiplos formatos — agora lendo do PostgreSQL.
 */
export async function GET(request: Request) {
  const ip = getClientIp(request)
  if (await isIpBlocked(ip)) {
    return NextResponse.json({ success: false, message: 'Acesso bloqueado.' }, { status: 403 })
  }
  await recordHit(ip, '/api/feedback/export').catch(() => {})
  if (!checkRateLimit(`export_${ip}`, 30, 60000).allowed) {
    return NextResponse.json({ success: false, message: 'Muitas tentativas. Aguarde 1 minuto.' }, { status: 429 })
  }

  const authHeader = request.headers.get('authorization')
  const auth = await verifyAdminSessionToken(authHeader)
  if (!auth.valid) {
    return NextResponse.json(
      { success: false, message: 'Acesso não autorizado.' },
      { status: 401 }
    )
  }

  try {
    const { searchParams } = new URL(request.url)
    const format   = (searchParams.get('format') || 'csv').toLowerCase()
    const category = searchParams.get('category')
    const status   = searchParams.get('status')
    const search   = searchParams.get('search')?.toLowerCase().trim()

    let items: FeedbackRecord[] = await readFeedbacks()

    if (category && category !== 'all') {
      items = items.filter(i => i.category.toLowerCase() === category.toLowerCase())
    }
    if (status && status !== 'all') {
      items = items.filter(i => {
        const s = i.status.toLowerCase()
        if (status === 'novo')            return s === 'novo' || s === 'pending'
        if (status === 'investigando')    return s === 'investigando' || s === 'analyzed'
        if (status === 'resolvido_v1.2') return s === 'resolvido_v1.2' || s === 'resolved'
        if (status === 'arquivado')       return s === 'arquivado' || s === 'archived'
        return s === status
      })
    }
    if (search) {
      items = items.filter(i =>
        (i.message    && i.message.toLowerCase().includes(search)) ||
        (i.title      && i.title.toLowerCase().includes(search)) ||
        (i.userName   && i.userName.toLowerCase().includes(search)) ||
        (i.userEmail  && i.userEmail.toLowerCase().includes(search))
      )
    }

    const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)

    if (format === 'csv') {
      const headers = ['ID','Data','Categoria','Prioridade','Status','Metodo','Usuario','Email','Titulo','Mensagem','Telemetria','Print','Versao']
      const esc = (s: string | null | undefined) => {
        let val = (s || '').replace(/"/g, '""').replace(/\r?\n/g, ' ')
        if (/^[=+\-@\t\r]/.test(val)) {
          val = `'${val}`
        }
        return `"${val}"`
      }
      const rows = items.map(i => [
        esc(i.id), esc(i.createdAt), esc(i.category),
        esc(i.isHighPriority ? 'ALTA' : 'NORMAL'),
        esc(i.status), esc(i.inputMethod), esc(i.userName),
        esc(i.userEmail), esc(i.title), esc(i.message),
        esc(i.deviceInfo), esc(i.screenshotBase64 || i.screenshotUrl ? 'SIM' : 'NÃO'),
        esc(i.appVersion)
      ].join(','))
      const csv = '\uFEFF' + [headers.join(','), ...rows].join('\r\n')
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="braga_feedbacks_${ts}.csv"`
        }
      })
    }

    if (format === 'json') {
      return new NextResponse(JSON.stringify(items, null, 2), {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="braga_feedbacks_${ts}.json"`
        }
      })
    }

    if (format === 'ai_prompt' || format === 'markdown' || format === 'ai') {
      const s = {
        total:       items.length,
        suggestions: items.filter(r => ['sugestao','suggestion'].includes(r.category)).length,
        bugs:        items.filter(r => r.category === 'bug').length,
        steps:       items.filter(r => r.category === 'passos').length,
        exams:       items.filter(r => r.category === 'exames').length,
        highPriority:items.filter(r => r.isHighPriority).length,
      }
      
      const sanitizeForMarkdown = (text: string | null | undefined): string => {
        if (!text) return ''
        return text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').replace(/<[^>]*>?/gm, '').trim()
      }

      const md = `# 📋 CONSOLIDAÇÃO DE FEEDBACKS — BRAGA SAÚDE
**Data:** ${new Date().toLocaleString('pt-BR')}  
**Total:** ${s.total} (${s.suggestions} Sugestões, ${s.bugs} Bugs, ${s.steps} Passos, ${s.exams} Exames, ${s.highPriority} Críticos)

---

## 🤖 PROMPT DE SISTEMA PARA IA

> **Você é o Diretor de Produto do Braga Saúde.**
> Analise os ${s.total} feedbacks abaixo dos usuários da plataforma.
> Agrupe por recorrência, identifique os 3 maiores gargalos técnicos e gere uma lista priorizada de melhorias.
>
> ### Diretrizes:
> 1. **Clusterização por Recorrência**
> 2. **Os 3 Maiores Gargalos Técnicos**
> 3. **Matriz Impacto vs. Esforço** — Quick Wins vs Projetos Estruturais
> 4. **Top 5 Tarefas Urgentes** com critérios de aceitação objetivos

---

## 📝 REGISTROS

${items.map((item, idx) => `### #${idx + 1} — [${item.category.toUpperCase()}] ${item.isHighPriority ? '🔴 CRÍTICO' : ''} (${item.status})
- **ID:** \`${item.id}\` | **Data:** ${new Date(item.createdAt).toLocaleString('pt-BR')}
- **Usuário:** ${item.userName || 'Anônimo'} ${item.userEmail ? `(${item.userEmail})` : ''}
- **Entrada:** ${item.inputMethod === 'voice' ? '🎤 Voz' : item.inputMethod === 'voice_edited' ? '🎤✏️ Voz Revisada' : '⌨️ Texto'}
- **Telemetria:** ${item.deviceInfo || 'N/A'}
${item.title ? `- **Título:** **${sanitizeForMarkdown(item.title)}**\n` : ''}- **Relato:**
> "${sanitizeForMarkdown(item.message).replace(/\n/g, '\n> ')}"

---
`).join('\n')}
*Fim dos dados. Prossiga com a análise estruturada.*`

      return new NextResponse(md, {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Disposition': `attachment; filename="braga_feedbacks_prompt_ia_${ts}.md"`
        }
      })
    }

    return NextResponse.json({ success: false, message: 'Formato inválido. Use: csv, json ou ai_prompt.' }, { status: 400 })
  } catch (error: unknown) {
    return NextResponse.json({ success: false, message: getErrorMessage(error) }, { status: 500 })
  }
}
