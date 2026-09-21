'use client'

import { useCallback, useEffect, useState } from 'react'
import { ShieldCheck, KeyRound, AlertTriangle, Check } from 'lucide-react'

type Status = { enabled: boolean; recoveryLeft: number } | null

function authHeaders(): Record<string, string> {
  const token = typeof window !== 'undefined' ? sessionStorage.getItem('braga_admin_token') : null
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }
}

function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : 'Erro inesperado.'
}

/**
 * D-WS4 — Tela de Seguranca: cadastro do TOTP da propria conta.
 *
 * O TOTP mestre (env) autoriza o CADASTRO de admins e nao aparece aqui.
 * Aqui o admin logado ativa o 2FA da sua conta: escaneia o QR, confirma
 * com um codigo e recebe os codigos de recuperacao de uso unico (so
 * nesta tela, uma unica vez).
 */
export default function SecurityPanel() {
  const [status, setStatus] = useState<Status>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [secret, setSecret] = useState<string | null>(null)
  const [confirmCode, setConfirmCode] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)

  const [disableCode, setDisableCode] = useState('')
  const [showDisable, setShowDisable] = useState(false)

  const loadStatus = useCallback(async () => {
    // Nenhum setState antes do primeiro await: assim nenhum setState roda
    // sincrono no corpo do effect (regra react-hooks). O loading inicial
    // vem do useState(true); nas recargas seguintes o indicador e `busy`.
    try {
      const res = await fetch('/api/auth/totp/status', { headers: authHeaders() })
      const data = await res.json()
      if (res.ok && data.success) {
        setStatus({ enabled: Boolean(data.enabled), recoveryLeft: Number(data.recoveryLeft ?? 0) })
      } else {
        setError(data.message || 'Não foi possível carregar o estado do 2FA.')
      }
    } catch {
      setError('Falha de comunicação ao carregar o 2FA.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // Padrao da codebase (ver FeedbackManager): a chamada vai num callback
    // adiado para nenhum setState rodar sincrono no corpo do effect — regra
    // react-hooks/set-state-in-effect.
    const timer = setTimeout(() => { void loadStatus() }, 0)
    return () => clearTimeout(timer)
  }, [loadStatus])

  const startEnroll = async () => {
    setError(null)
    setRecoveryCodes(null)
    setConfirmCode('')
    setBusy(true)
    try {
      const res = await fetch('/api/auth/totp/enroll', { method: 'POST', headers: authHeaders() })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Falha ao gerar o QR code.')
      setQrDataUrl(data.qrDataUrl)
      setSecret(data.secret)
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  const confirmEnroll = async () => {
    const code = confirmCode.replace(/\D/g, '')
    if (code.length !== 6) {
      setError('Digite o código de 6 dígitos gerado no aplicativo.')
      return
    }
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/auth/totp/confirm', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ totpCode: code })
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Código inválido ou expirado.')
      setRecoveryCodes(data.recoveryCodes as string[])
      setQrDataUrl(null)
      setSecret(null)
      setConfirmCode('')
      await loadStatus()
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  const disable2fa = async () => {
    const code = disableCode.replace(/\D/g, '')
    if (code.length !== 6) {
      setError('Digite o código de 6 dígitos atual.')
      return
    }
    setError(null)
    setBusy(true)
    try {
      const res = await fetch('/api/auth/totp/disable', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ totpCode: code })
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.message || 'Código inválido ou expirado.')
      setShowDisable(false)
      setDisableCode('')
      await loadStatus()
    } catch (e) {
      setError(errMsg(e))
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-6 text-sm text-gray-500">
        Carregando configurações de segurança...
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Card de estado */}
      <div className="bg-white rounded-2xl border border-gray-200 p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl" style={{ background: '#E6FAF5' }}>
              <ShieldCheck size={22} style={{ color: '#00A884' }} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">Autenticação em Dois Fatores</h2>
              <p className="text-sm text-gray-500 mt-0.5">
                Quando ativa, todo login exige a senha <strong>e</strong> o código do seu Google Authenticator.
              </p>
            </div>
          </div>

          {status?.enabled ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={{ background: '#E6FAF5', color: '#005c46', border: '1px solid #b2f0e0' }}>
              <Check size={13} /> 2FA ativo
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full"
              style={{ background: '#FFF7ED', color: '#9A3412', border: '1px solid #FED7AA' }}>
              <AlertTriangle size={13} /> 2FA desativado
            </span>
          )}
        </div>

        {status?.enabled && (
          <div className="mt-4 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-700 flex items-center gap-2">
            <KeyRound size={15} className="text-gray-500 shrink-0" />
            <span>
              Códigos de recuperação restantes: <strong>{status.recoveryLeft}</strong> de 8.
              Use um no login se perder o aparelho com o autenticador (cada código serve uma vez).
            </span>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
            <span className="font-bold shrink-0">Erro:</span>
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex flex-wrap gap-2.5">
          {status?.enabled ? (
            <>
              <button
                onClick={startEnroll}
                disabled={busy}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 transition disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Gerando...' : 'Reconfigurar QR code'}
              </button>
              {!showDisable ? (
                <button
                  onClick={() => { setShowDisable(true); setError(null) }}
                  className="px-4 py-2 rounded-xl text-sm font-semibold text-red-700 bg-white border border-red-200 hover:bg-red-50 transition cursor-pointer"
                >
                  Desativar 2FA
                </button>
              ) : null}
            </>
          ) : (
            <button
              onClick={startEnroll}
              disabled={busy}
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition shadow-sm disabled:opacity-50 cursor-pointer"
              style={{ background: busy ? '#007a60' : '#00A884' }}
            >
              {busy ? 'Gerando...' : 'Ativar 2FA'}
            </button>
          )}
        </div>

        {showDisable && (
          <div className="mt-4 p-4 rounded-xl border border-red-200 bg-red-50/50">
            <label htmlFor="disable-totp" className="block text-xs font-semibold uppercase text-red-800 mb-1.5">
              Código atual do autenticador (confirma a desativação)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                id="disable-totp"
                maxLength={6}
                value={disableCode}
                onChange={(e) => setDisableCode(e.target.value.replace(/\D/g, ''))}
                className="flex-1 tracking-widest text-center text-lg font-mono px-3 py-2 border-2 border-red-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900"
                style={{ '--tw-ring-color': '#dc2626' } as React.CSSProperties}
                placeholder="000000"
              />
              <button
                onClick={disable2fa}
                disabled={busy || disableCode.length !== 6}
                className="px-4 py-2 rounded-xl text-sm font-semibold text-white bg-red-600 hover:bg-red-700 transition disabled:opacity-50 cursor-pointer"
              >
                Confirmar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Fluxo de ativacao: QR + confirmacao */}
      {qrDataUrl && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <h3 className="text-base font-bold text-gray-900 mb-1">Escaneie no Google Authenticator</h3>
          <p className="text-sm text-gray-500 mb-4">
            Adicione uma nova conta no app e escaneie o código abaixo. Depois digite o código de 6 dígitos para confirmar.
          </p>
          <div className="flex flex-col items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qrDataUrl} alt="QR code do TOTP da conta" className="w-56 h-56 border border-gray-200 rounded-2xl p-2" />
            {secret && (
              <p className="text-xs text-gray-500 text-center">
                Não consegue escanear? Digite a chave manualmente:{' '}
                <code className="font-mono bg-gray-100 px-1.5 py-0.5 rounded text-gray-800 break-all">{secret}</code>
              </p>
            )}
            <div className="w-full max-w-xs">
              <label htmlFor="confirm-totp" className="block text-xs font-semibold uppercase text-emerald-800 mb-1.5">
                Código gerado (6 dígitos)
              </label>
              <input
                type="text"
                id="confirm-totp"
                maxLength={6}
                value={confirmCode}
                onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, ''))}
                className="w-full tracking-widest text-center text-xl font-mono px-3.5 py-2.5 border-2 border-emerald-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 bg-emerald-50/30"
                style={{ '--tw-ring-color': '#00A884' } as React.CSSProperties}
                placeholder="000000"
              />
            </div>
            <button
              onClick={confirmEnroll}
              disabled={busy || confirmCode.length !== 6}
              className="w-full max-w-xs px-4 py-2.5 rounded-xl text-sm font-semibold text-white transition shadow-sm disabled:opacity-50 cursor-pointer"
              style={{ background: busy ? '#007a60' : '#00A884' }}
            >
              {busy ? 'Confirmando...' : 'Confirmar e ativar 2FA'}
            </button>
          </div>
        </div>
      )}

      {/* Codigos de recuperacao: aparecem UMA vez */}
      {recoveryCodes && recoveryCodes.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6">
          <div className="flex items-start gap-3 mb-4">
            <AlertTriangle size={20} className="text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-base font-bold text-gray-900">Guarde estes códigos de recuperação</h3>
              <p className="text-sm text-gray-500 mt-0.5">
                Eles aparecem <strong>apenas esta vez</strong>. Cada um pode ser usado uma única vez no lugar do código do
                autenticador, caso você perca o aparelho.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {recoveryCodes.map((code, i) => (
              <code
                key={i}
                className="font-mono text-sm text-center px-2 py-2 rounded-lg bg-gray-50 border border-gray-200 text-gray-800"
              >
                {code}
              </code>
            ))}
          </div>
          <button
            onClick={() => { setRecoveryCodes(null); loadStatus() }}
            className="mt-5 px-4 py-2 rounded-xl text-sm font-semibold text-white transition shadow-sm cursor-pointer"
            style={{ background: '#00A884' }}
          >
            Já salvei os códigos
          </button>
        </div>
      )}
    </div>
  )
}
