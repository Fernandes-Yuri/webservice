'use client'

import Link from 'next/link'
import { useState } from 'react'
import NativeChallenge, { ChallengeAnswer } from '@/components/NativeChallenge'

export default function RecoverPasswordPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [code, setCode] = useState('')
  const [antiBot, setAntiBot] = useState<ChallengeAnswer | null>(null)
  const [resetKey, setResetKey] = useState(0)
  const [challengeArmed, setChallengeArmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    if (password !== confirmation) { setError('A confirmação de senha não confere.'); return }
    setBusy(true)
    try {
      const response = await fetch('/api/auth/password-reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password, masterTotpCode: code, antiBot }) })
      const result = await response.json()
      if (!response.ok || !result.success) throw new Error(result.message || 'Não foi possível recuperar a senha.')
      sessionStorage.removeItem('braga_admin_token')
      sessionStorage.removeItem('braga_admin_auth')
      setPassword(''); setConfirmation(''); setCode(''); setSuccess(result.message)
    } catch (err) { setError(err instanceof Error ? err.message : 'Falha de conexão.'); setResetKey(k => k + 1) }
    finally { setBusy(false) }
  }

  const inputClass = 'mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-slate-900'
  return <main className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
    <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-sm space-y-5">
      <h1 className="text-2xl font-bold text-slate-900">Recuperar senha</h1>
      <p className="text-sm text-slate-600">A recuperação exige autorização do administrador mestre, com o mesmo autenticador usado para criar contas. O segundo fator pessoal permanece ativo.</p>
      {success ? <p role="status" className="rounded-xl bg-emerald-50 p-4 text-emerald-900">{success}</p> :
        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm">E-mail da conta<input type="email" autoComplete="username" required value={email} onChange={e => { setEmail(e.target.value); if (e.target.value) setChallengeArmed(true) }} className={inputClass} /></label>
          <label className="block text-sm">Nova senha<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => { setPassword(e.target.value); if (e.target.value) setChallengeArmed(true) }} className={inputClass} /></label>
          <label className="block text-sm">Confirmar nova senha<input type="password" autoComplete="new-password" minLength={8} required value={confirmation} onChange={e => setConfirmation(e.target.value)} className={inputClass} /></label>
          <label className="block text-sm">Código do autenticador mestre<input inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} className={inputClass} /></label>
          {challengeArmed && <NativeChallenge key={resetKey} purpose="reset" resetKey={resetKey} onAnswer={setAntiBot} />}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <button disabled={busy || !antiBot} className="w-full rounded-xl bg-emerald-700 py-3 font-semibold text-white disabled:opacity-50">{busy ? 'Validando...' : 'Autorizar nova senha'}</button>
        </form>}
      <Link href="/sign-in" className="block text-center text-sm text-emerald-800 underline">Voltar para o login</Link>
    </div>
  </main>
}
