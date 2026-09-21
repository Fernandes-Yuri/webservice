'use client'

/**
 * Painel de métricas do produto (D-WS1 / D50).
 *
 * Todos os números vêm do Gateway API, mas o browser NUNCA o chama direto:
 * cada métrica passa por uma rota do próprio portal (/api/admin/metrics/*)
 * que verifica a sessão admin (HMAC) no servidor e só então usa o
 * SERVICE_TOKEN. O token de serviço fica no servidor, nunca no bundle do
 * cliente — credencial de máquina não é confiável no browser.
 *
 * As métricas são aggregate-only: o gateway só devolve contagens e suprime
 * buckets com menos de 5 usuários (k-anonimato), então nenhum número aqui
 * isola um indivíduo.
 *
 * Não há dados de saúde, nomes ou e-mails nesta tela — nunca.
 */
import { useEffect, useState } from 'react'
import {
  Activity,
  Bell,
  TrendingUp,
  BarChart3,
  AlertTriangle,
} from 'lucide-react'
import type {
  ActiveUsersMetrics,
  EngagementMetrics,
  NotificationsMetrics,
  FeatureUsageMetrics,
} from '@/lib/gateway'

/** Chamada autenticada ao portal (não ao gateway): sessão admin no header. */
async function adminFetch<T>(path: string): Promise<T> {
  const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
  const res = await fetch(path, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  const data = await res.json()
  if (!res.ok || !data.success) {
    throw new Error(data.message || `Falha ao carregar (${res.status}).`)
  }
  return data as T
}

type Carregando = { [k: string]: boolean }
type Erros = { [k: string]: string | null }

export default function MetricsPanel() {
  const [ativos, setAtivos] = useState<ActiveUsersMetrics | null>(null)
  const [engaj, setEngaj] = useState<EngagementMetrics | null>(null)
  const [notif, setNotif] = useState<NotificationsMetrics | null>(null)
  const [uso, setUso] = useState<FeatureUsageMetrics | null>(null)
  const [carregando, setCarregando] = useState<Carregando>({})
  const [erros, setErros] = useState<Erros>({})

  async function carregar() {
    const runs: [string, () => Promise<void>][] = [
      [
        'ativos',
        async () => {
          const r = await adminFetch<ActiveUsersMetrics>('/api/admin/metrics/active-users?days=7')
          setAtivos(r)
        },
      ],
      [
        'engaj',
        async () => {
          const r = await adminFetch<EngagementMetrics>('/api/admin/metrics/engagement')
          setEngaj(r)
        },
      ],
      [
        'notif',
        async () => {
          const r = await adminFetch<NotificationsMetrics>('/api/admin/metrics/notifications')
          setNotif(r)
        },
      ],
      [
        'uso',
        async () => {
          const r = await adminFetch<FeatureUsageMetrics>('/api/admin/metrics/feature-usage?days=30')
          setUso(r)
        },
      ],
    ]
    for (const [chave, fn] of runs) {
      setCarregando((c) => ({ ...c, [chave]: true }))
      setErros((e) => ({ ...e, [chave]: null }))
      try {
        await fn()
      } catch (err) {
        setErros((e) => ({
          ...e,
          [chave]: err instanceof Error ? err.message.slice(0, 120) : 'falha',
        }))
      } finally {
        setCarregando((c) => ({ ...c, [chave]: false }))
      }
    }
  }

  useEffect(() => {
    void carregar()
  }, [])

  const pct = (n: number) =>
    n === undefined || n === null || Number.isNaN(n)
      ? '—'
      : `${(n * 100).toFixed(1)}%`

  // Bucket suprimido (k-anonimato): o gateway devolve null de propósito.
  const bucket = (v: number | null) =>
    v === null || v === undefined ? 'poucos dados' : String(v)

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 size={20} style={{ color: '#00A884' }} />
          <h2 className="text-lg font-bold text-gray-800">Métricas do Produto</h2>
        </div>
        <button
          onClick={() => void carregar()}
          className="text-xs font-medium px-3 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50"
        >
          Atualizar
        </button>
      </div>

      <p className="text-xs text-gray-500 -mt-2">
        Dados agregados via Gateway API. Buckets com poucos usuários são
        suprimidos para proteger a identidade (k-anonimato).
      </p>

      {/* Cartões de KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          titulo="Usuários ativos (7d)"
          valor={carregando.ativos ? '…' : ativos ? String(ativos.activeUsers) : '—'}
          sub={
            ativos
              ? `${ativos.totalUsers} cadastrados · ${pct(
                  ativos.totalUsers ? ativos.activeUsers / ativos.totalUsers : 0
                )} ativos`
              : erros.ativos || ''
          }
          icone={<Activity size={18} style={{ color: '#00A884' }} />}
          erro={erros.ativos}
        />
        <KpiCard
          titulo="Opt-in notificações"
          valor={carregando.notif ? '…' : notif ? pct(notif.optInRate) : '—'}
          sub={
            notif
              ? `${notif.notificationsEnabled} de ${notif.totalUsers} usuários`
              : erros.notif || ''
          }
          icone={<Bell size={18} style={{ color: '#3b82f6' }} />}
          erro={erros.notif}
        />
        <KpiCard
          titulo="Sequência (streak)"
          valor={
            carregando.engaj
              ? '…'
              : engaj && engaj.streakDistribution.length
              ? bucket(engaj.streakDistribution.find((s) => s.faixa === '7+')?.usuarios ?? null)
              : '—'
          }
          sub="pessoas com 7+ dias seguidos"
          icone={<TrendingUp size={18} style={{ color: '#f59e0b' }} />}
          erro={erros.engaj}
        />
        <KpiCard
          titulo="Ações registradas (30d)"
          valor={
            carregando.uso
              ? '…'
              : uso
              ? String(
                  uso.topActions.reduce((a, t) => a + (t.total ?? 0), 0)
                )
              : '—'
          }
          sub="eventos no período"
          icone={<BarChart3 size={18} style={{ color: '#8b5cf6' }} />}
          erro={erros.uso}
        />
      </div>

      {/* Distribuições */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Distribuicao
          titulo="Sequência de uso (streak)"
          itens={(engaj?.streakDistribution ?? []).map((s) => ({
            label: s.faixa,
            valor: bucket(s.usuarios),
          }))}
          carregando={carregando.engaj}
        />
        <Distribuicao
          titulo="Nível dos usuários"
          itens={(engaj?.levelDistribution ?? []).map((s) => ({
            label: s.faixa,
            valor: bucket(s.usuarios),
          }))}
          carregando={carregando.engaj}
        />
        <Distribuicao
          titulo="Ações por canal"
          itens={(notif?.actionsByChannel ?? []).map((s) => ({
            label: s.channel,
            valor: bucket(s.total),
          }))}
          carregando={carregando.notif}
        />
        <Distribuicao
          titulo="Features mais usadas (30d)"
          itens={(uso?.topActions ?? []).map((s) => ({
            label: s.action,
            valor: bucket(s.total),
          }))}
          carregando={carregando.uso}
        />
      </div>
    </div>
  )
}

function KpiCard({
  titulo,
  valor,
  sub,
  icone,
  erro,
}: {
  titulo: string
  valor: string
  sub: string
  icone: React.ReactNode
  erro?: string | null
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
          {titulo}
        </span>
        {icone}
      </div>
      {erro ? (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-amber-700">
          <AlertTriangle size={13} />
          <span>Sem dados no momento</span>
        </div>
      ) : (
        <>
          <div className="mt-1.5 text-2xl font-bold text-gray-800">{valor}</div>
          {sub && <div className="mt-0.5 text-xs text-gray-500">{sub}</div>}
        </>
      )}
    </div>
  )
}

function Distribuicao({
  titulo,
  itens,
  carregando,
}: {
  titulo: string
  itens: { label: string; valor: string }[]
  carregando?: boolean
}) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
      <h3 className="text-sm font-semibold text-gray-700 mb-3">{titulo}</h3>
      {carregando ? (
        <div className="text-xs text-gray-400">carregando…</div>
      ) : itens.length === 0 ? (
        <div className="text-xs text-gray-400">sem dados</div>
      ) : (
        <ul className="space-y-2">
          {itens.map((i) => (
            <li
              key={i.label}
              className="flex items-center justify-between text-sm"
            >
              <span className="text-gray-600 truncate max-w-[60%]">
                {i.label}
              </span>
              <span className="font-mono text-sm font-semibold text-gray-800">
                {i.valor}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
