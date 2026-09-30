'use client'

import { useState, useRef, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { LogIn, UserPlus, ShieldCheck, KeyRound, Clock, Lock, Mail, User } from 'lucide-react'
import NativeChallenge, { ChallengeAnswer } from '@/components/NativeChallenge'
import Link from 'next/link'

function BragaLogo() {
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label="Braga Saúde"
      className="h-[76px] w-[76px] drop-shadow-[0_12px_24px_rgba(0,74,58,0.24)]"
    >
      <path
        fill="#00A884"
        d="M20 5Q5 5 5 20v60q0 15 15 15h60q15 0 15-15V20Q95 5 80 5Z"
      />
      <path
        d="M14 50h16l7-20 9 40 7-32 6 19 6-7h21"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function InactivityBanner() {
  const searchParams = useSearchParams()
  const reason = searchParams.get('reason')
  if (reason !== 'inactivity') return null
  return (
    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 text-xs flex items-center gap-2.5">
      <Clock className="text-amber-600 shrink-0" size={18} />
      <span>
        <strong>Sessão encerrada:</strong> Desconexão automática após 10 minutos de inatividade. Por favor, entre novamente.
      </span>
    </div>
  )
}

export default function SignInPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [totpCode, setTotpCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [antiBot, setAntiBot] = useState<ChallengeAnswer | null>(null)
  const [challengeKey, setChallengeKey] = useState(0)
  // O desafio só é disparado depois que o operador começa a preencher
  // e-mail ou senha — nunca junto com o formulário ainda vazio.
  const [challengeArmed, setChallengeArmed] = useState(false)
  // D-WS4: login em dois passos (senha -> TOTP da conta / codigo de recuperacao)
  const [loginStep, setLoginStep] = useState<'password' | 'totp'>('password')
  const [totpLoginCode, setTotpLoginCode] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [useRecovery, setUseRecovery] = useState(false)
  const router = useRouter()

  // AUD-WS(B): o setTimeout de redirect nao tinha cleanup — se o operador
  // saisse da tela (ou o componente desmontasse por outra razao) nos 1s da
  // mensagem de sucesso, o timer disparava router.push em componente
  // desmontado. Ref + cleanup no unmount.
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current)
    }
  }, [])

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)
    setLoading(true)
    try {
      const res = await fetch('/api/auth/login-step1', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, antiBot })
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Credenciais inválidas.')
      }

      // D-WS4: senha aceita, mas a conta tem 2FA ativo — o servidor NAO
      // emite token neste passo. Vai pro segundo fator (TOTP da conta ou
      // codigo de recuperacao) antes de conceder qualquer acesso.
      if (data.requiresTotp) {
        setLoginStep('totp')
        setChallengeKey(k => k + 1)
        setAntiBot(null)
        setUseRecovery(false)
        setTotpLoginCode('')
        setRecoveryCode('')
        setLoading(false)
        return
      }

      if (data.token && typeof window !== 'undefined') {
        sessionStorage.setItem('braga_admin_token', data.token)
        sessionStorage.setItem('braga_admin_auth', JSON.stringify({ email, role: data.user?.role, ts: Date.now() }))
      }
      router.push('/dashboard')
    } catch (err: unknown) {
      setAntiBot(null)
      setChallengeKey(k => k + 1)
      setError(err instanceof Error ? err.message : 'Erro ao realizar login.')
      setLoading(false)
    }
  }

  // D-WS4 — Segundo passo: reenvia email+senha (ja validados no passo 1)
  // junto com o TOTP da conta, ou um codigo de recuperacao de uso unico.
  const handleLoginStep2Submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    const digits = totpLoginCode.replace(/\D/g, '')
    if (useRecovery) {
      if (!recoveryCode.trim()) {
        setError('Digite um código de recuperação.')
        return
      }
    } else if (digits.length !== 6) {
      setError('Digite o código de 6 dígitos do Google Authenticator.')
      return
    }

    setLoading(true)
    try {
      // Passo 2 não pede desafio de novo: o passo 1 já validou a senha com
      // o antirrobô; aqui a proteção é o rate limit por IP e por conta.
      const res = await fetch('/api/auth/login-step2', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          useRecovery
            ? { email, password, recoveryCode: recoveryCode.trim() }
            : { email, password, totpCode: digits }
        )
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Falha na autenticação em dois fatores.')
      }

      if (data.token && typeof window !== 'undefined') {
        sessionStorage.setItem('braga_admin_token', data.token)
        sessionStorage.setItem('braga_admin_auth', JSON.stringify({ email, role: data.user?.role, ts: Date.now() }))
      }
      router.push('/dashboard')
    } catch (err: unknown) {
      setAntiBot(null)
      setChallengeKey(k => k + 1)
      setError(err instanceof Error ? err.message : 'Erro ao confirmar o segundo fator.')
      setLoading(false)
    }
  }

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSuccessMsg(null)

    if (password !== confirmPassword) {
      setError('A confirmação de senha não confere.')
      return
    }

    if (password.length < 8) {
      setError('A senha deve conter no mínimo 8 caracteres.')
      return
    }

    if (totpCode.trim().length !== 6) {
      setError('Digite o código de 6 dígitos do Google Authenticator.')
      return
    }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          email,
          password,
          masterTotpCode: totpCode,
          antiBot
        })
      })
      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Falha ao criar conta.')
      }

      setSuccessMsg('Conta criada com sucesso! Redirecionando para o painel...')
      if (data.token && typeof window !== 'undefined') {
        sessionStorage.setItem('braga_admin_token', data.token)
        sessionStorage.setItem('braga_admin_auth', JSON.stringify({ email, role: 'admin', ts: Date.now() }))
      }
      redirectTimer.current = setTimeout(() => {
        router.push('/dashboard')
      }, 1000)
    } catch (err: unknown) {
      setAntiBot(null)
      setChallengeKey(k => k + 1)
      setError(err instanceof Error ? err.message : 'Erro ao registrar conta.')
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex">
      {/* Painel esquerdo — identidade esmeralda */}
      <div className="hidden lg:flex lg:w-1/2 flex-col items-center justify-center p-12"
        style={{ background: 'linear-gradient(145deg, #00A884 0%, #007a60 100%)' }}>
        {/* Símbolo oficial Braga Saúde */}
        <div className="mb-6 rounded-[28px] border border-white/70 bg-white p-3 shadow-[0_18px_50px_rgba(0,74,58,0.22)]">
          <BragaLogo />
        </div>
        <h1 className="text-4xl font-bold text-white tracking-tight">BragaSaúde</h1>
        <p className="text-white/90 text-lg mt-2 font-medium">Painel Administrativo</p>
        <p className="text-white/70 text-sm mt-4 max-w-xs text-center leading-relaxed">
          Painel de gestão, monitoramento e métricas da plataforma.
        </p>
        {/* Dots decorativos */}
        <div className="flex gap-2 mt-10">
          {[0, 1, 2].map(i => (
            <div key={i} className="w-2 h-2 rounded-full bg-white/20" />
          ))}
        </div>
      </div>

      {/* Painel direito — formulários com abas */}
      <div className="flex-1 flex items-center justify-center p-6 bg-gray-50/50">
        <div className="w-full max-w-md bg-white p-8 rounded-2xl border border-gray-200/80 shadow-sm space-y-6">
          <div className="text-center">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl mb-3"
              style={{ background: '#E6FAF5' }}>
              {mode === 'login'
                ? <LogIn size={24} style={{ color: '#00A884' }} />
                : <UserPlus size={24} style={{ color: '#00A884' }} />}
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              {mode === 'login' ? 'Entrar no Painel' : 'Criar Nova Conta'}
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              {mode === 'login'
                ? 'Informe suas credenciais de acesso'
                : 'Acesso autorizado pelo Google Authenticator'}
            </p>
          </div>

          {/* Abas Alternadoras */}
          <div className="flex p-1 bg-gray-100 rounded-xl border border-gray-200 text-sm font-medium">
            <button
              type="button"
              onClick={() => { setMode('login'); setLoginStep('password'); setError(null); setSuccessMsg(null) }}
              className={`flex-1 py-2 text-center rounded-lg transition ${
                mode === 'login'
                  ? 'bg-white text-gray-900 shadow-sm font-semibold'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => { setMode('register'); setLoginStep('password'); setError(null); setSuccessMsg(null) }}
              className={`flex-1 py-2 text-center rounded-lg transition ${
                mode === 'register'
                  ? 'bg-white text-gray-900 shadow-sm font-semibold'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              Criar Conta
            </button>
          </div>

          <Suspense fallback={null}>
            <InactivityBanner />
          </Suspense>

          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl flex items-start gap-2">
              <span className="font-bold shrink-0">Erro:</span>
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-start gap-2">
              <ShieldCheck size={16} className="text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'login' ? (
            loginStep === 'totp' ? (
            /* D-WS4 — PASSO 2: SEGUNDO FATOR (TOTP DA CONTA OU RECUPERAÇÃO) */
            <form onSubmit={handleLoginStep2Submit} className="space-y-4">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-start gap-2.5 leading-relaxed">
                <ShieldCheck className="text-emerald-700 shrink-0 mt-0.5" size={18} />
                <span>
                  Senha verificada. Esta conta usa <strong>autenticação em dois fatores</strong>. Digite o código do seu Google Authenticator.
                </span>
              </div>

              {!useRecovery ? (
                <div>
                  <label htmlFor="login-totp" className="block text-xs font-semibold uppercase text-emerald-800 mb-1.5 flex items-center justify-between">
                    <span>Código do Autenticador (6 dígitos)</span>
                    <KeyRound size={14} className="text-emerald-700" />
                  </label>
                  <input
                    type="text"
                    id="login-totp"
                    maxLength={6}
                    value={totpLoginCode}
                    onChange={(e) => setTotpLoginCode(e.target.value.replace(/\D/g, ''))}
                    required
                    autoFocus
                    className="w-full tracking-widest text-center text-xl font-mono px-3.5 py-2.5 border-2 border-emerald-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 bg-emerald-50/30"
                    style={{ '--tw-ring-color': '#00A884' } as React.CSSProperties}
                    placeholder="000000"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="login-recovery" className="block text-xs font-semibold uppercase text-emerald-800 mb-1.5">
                    Código de Recuperação (uso único)
                  </label>
                  <input
                    type="text"
                    id="login-recovery"
                    value={recoveryCode}
                    onChange={(e) => setRecoveryCode(e.target.value.toUpperCase())}
                    required
                    autoFocus
                    className="w-full tracking-widest text-center text-base font-mono px-3.5 py-2.5 border-2 border-emerald-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 bg-emerald-50/30"
                    style={{ '--tw-ring-color': '#00A884' } as React.CSSProperties}
                    placeholder="ABCD-1234-EFGH"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={() => { setUseRecovery((v) => !v); setError(null) }}
                className="text-xs text-gray-500 hover:text-emerald-700 transition w-full text-center"
              >
                {useRecovery
                  ? 'Usar o código do Google Authenticator'
                  : 'Sem acesso ao autenticador? Usar um código de recuperação'}
              </button>

              <button
                type="submit"
                disabled={loading || (useRecovery ? !recoveryCode.trim() : totpLoginCode.length !== 6)}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-white font-semibold rounded-xl transition shadow-sm disabled:opacity-50 text-sm cursor-pointer mt-2"
                style={{ background: loading ? '#007a60' : '#00A884' }}
              >
                <ShieldCheck size={17} />
                {loading ? 'Confirmando...' : 'Confirmar e Entrar'}
              </button>

              <button
                type="button"
                onClick={() => { setLoginStep('password'); setError(null); setTotpLoginCode(''); setRecoveryCode(''); setUseRecovery(false) }}
                className="text-xs text-gray-400 hover:text-gray-700 transition w-full text-center"
              >
                ← Voltar para a senha
              </button>
            </form>
            ) : (
            /* PASSO 1: E-MAIL + SENHA */
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold uppercase text-gray-600 mb-1.5">
                  E-mail
                </label>
                <div className="relative">
                  <input
                    type="email"
                    id="login-email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (e.target.value) setChallengeArmed(true) }}
                    required
                    autoComplete="email"
                    className="w-full pl-10 pr-3.5 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 text-sm transition"
                    style={{ '--tw-ring-color': '#00A884' } as React.CSSProperties}
                    placeholder="seu.email@exemplo.com"
                  />
                  <Mail className="absolute left-3.5 top-3 text-gray-500" size={18} />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold uppercase text-gray-600 mb-1.5">
                  Senha
                </label>
                <div className="relative">
                  <input
                    type="password"
                    id="login-password"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (e.target.value) setChallengeArmed(true) }}
                    required
                    autoComplete="current-password"
                    className="w-full pl-10 pr-3.5 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 text-sm transition"
                    style={{ '--tw-ring-color': '#00A884' } as React.CSSProperties}
                    placeholder="••••••••"
                  />
                  <Lock className="absolute left-3.5 top-3 text-gray-500" size={18} />
                </div>
              </div>

              {challengeArmed && <NativeChallenge key={`${mode}-${challengeKey}`} purpose={mode} resetKey={challengeKey} onAnswer={setAntiBot} />}

              <button
                type="submit"
                disabled={loading || !antiBot}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-white font-semibold rounded-xl transition shadow-sm disabled:opacity-50 text-sm cursor-pointer mt-2"
                style={{ background: loading ? '#007a60' : '#00A884' }}
              >
                <LogIn size={17} />
                {loading ? 'Autenticando...' : 'Entrar no Sistema'}
              </button>
              <Link href="/recover-password" className="block text-center text-sm text-emerald-800 underline">Esqueci minha senha</Link>
            </form>
            )
          ) : (
            /* FORMULÁRIO DE CADASTRO COM TOTP MASTER */
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-start gap-2.5 leading-relaxed">
                <ShieldCheck className="text-emerald-700 shrink-0 mt-0.5" size={18} />
                <span>
                  Para criar um novo acesso, é necessário autorizar com o <strong>código de 6 dígitos gerado no Google Authenticator</strong> do administrador master.
                </span>
              </div>

              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold uppercase text-gray-600 mb-1.5">
                  Nome Completo
                </label>
                <div className="relative">
                  <input
                    type="text"
                    id="reg-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    autoComplete="name"
                    className="w-full pl-10 pr-3.5 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 text-sm"
                    style={{ '--tw-ring-color': '#00A884' } as React.CSSProperties}
                    placeholder="Administrador"
                  />
                  <User className="absolute left-3.5 top-3 text-gray-500" size={18} />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold uppercase text-gray-600 mb-1.5">
                  E-mail
                </label>
                <div className="relative">
                  <input
                    type="email"
                    id="reg-email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (e.target.value) setChallengeArmed(true) }}
                    required
                    autoComplete="email"
                    className="w-full pl-10 pr-3.5 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 text-sm"
                    style={{ '--tw-ring-color': '#00A884' } as React.CSSProperties}
                    placeholder="admin@bragasaude.online"
                  />
                  <Mail className="absolute left-3.5 top-3 text-gray-500" size={18} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-password" className="block text-xs font-semibold uppercase text-gray-600 mb-1.5">
                    Senha (mín. 8)
                  </label>
                  <input
                    type="password"
                    id="reg-password"
                    value={password}
                    onChange={(e) => { setPassword(e.target.value); if (e.target.value) setChallengeArmed(true) }}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 text-sm"
                    placeholder="••••••••"
                  />
                </div>
                <div>
                  <label htmlFor="reg-confirm" className="block text-xs font-semibold uppercase text-gray-600 mb-1.5">
                    Confirmar Senha
                  </label>
                  <input
                    type="password"
                    id="reg-confirm"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={8}
                    autoComplete="new-password"
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 text-sm"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-totp" className="block text-xs font-semibold uppercase text-emerald-800 mb-1.5 flex items-center justify-between">
                  <span>Código Google Authenticator (6 dígitos)</span>
                  <KeyRound size={14} className="text-emerald-700" />
                </label>
                <input
                  type="text"
                  id="reg-totp"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                  required
                  className="w-full tracking-widest text-center text-xl font-mono px-3.5 py-2.5 border-2 border-emerald-300 rounded-xl focus:outline-none focus:ring-2 text-gray-900 bg-emerald-50/30"
                  style={{ '--tw-ring-color': '#00A884' } as React.CSSProperties}
                  placeholder="000000"
                />
              </div>

              {challengeArmed && <NativeChallenge key={`${mode}-${challengeKey}`} purpose={mode} resetKey={challengeKey} onAnswer={setAntiBot} />}

              <button
                type="submit"
                disabled={loading || !antiBot || totpCode.length !== 6}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-white font-semibold rounded-xl transition shadow-sm disabled:opacity-50 text-sm cursor-pointer mt-2"
                style={{ background: loading ? '#007a60' : '#00A884' }}
              >
                <UserPlus size={17} />
                {loading ? 'Validando e Criando...' : 'Autorizar e Criar Conta'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
