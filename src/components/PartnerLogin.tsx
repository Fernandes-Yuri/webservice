'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import QRCode from 'qrcode'
import PartnerBrandMark from '@/components/PartnerBrandMark'
import { partnerBrandColors } from '@/lib/partner-brand'

type Setup = { secret: string; otpauthUri: string; recoveryCodes: string[] }
type LoginStep = 'password' | 'activate' | 'challenge'
class PartnerMfaError extends Error {
  constructor(message: string, readonly status: number) { super(message) }
}
export default function PartnerLogin({ programName, primaryColor, logoSrc, initialStep = 'password' }: { programName: string; primaryColor?: string; logoSrc?: string; initialStep?: LoginStep }) {
  const router = useRouter()
  const [step, setStep] = useState<LoginStep>(initialStep)
  const [setup, setSetup] = useState<Setup | null>(null)
  const [qr, setQr] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function send(action: string, body: object) {
    const res = await fetch(`/api/parceiro/mfa/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = await res.json()
    if (!res.ok) throw new PartnerMfaError(data.detail || 'Falha ao autenticar.', res.status)
    return data
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    try {
      if (step === 'password') {
        const data = await send('login-step1', { email: form.get('email'), password: form.get('password') })
        event.currentTarget?.reset()
        if (data.status === 'AUTHENTICATED') window.location.replace('/parceiro')
        else if (data.status === 'MFA_SETUP_REQUIRED') router.replace('/ativar-2fa')
        else setStep('challenge')
      } else {
        await send(step === 'activate' ? 'confirm' : 'login-step2', { code: form.get('code'), saved })
        // Navegação completa garante que o navegador carregue CSP e Permissions-Policy de /parceiro (LiveKit + câmera/microfone).
        window.location.replace('/parceiro')
      }
    } catch (e) {
      if (e instanceof PartnerMfaError && e.status === 403) {
        setSetup(null); setSaved(false); setStep('password')
      }
      setError(e instanceof Error ? e.message : 'Falha ao autenticar.')
    }
    finally { setBusy(false) }
  }
  async function enroll() {
    setBusy(true); setError('')
    try { const data = await send('setup', {}); setSetup(data); setQr(await QRCode.toDataURL(data.otpauthUri)) }
    catch (e) {
      if (e instanceof PartnerMfaError && e.status === 409) setStep('challenge')
      else if (e instanceof PartnerMfaError && e.status === 403) {
        setSetup(null); setSaved(false); setStep('password')
      }
      setError(e instanceof Error ? e.message : 'Falha ao ativar.')
    }
    finally { setBusy(false) }
  }
  const brandColors = partnerBrandColors(primaryColor)
  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100/90 px-4 py-10">
      <main
        className="w-full max-w-lg space-y-6 rounded-2xl bg-white p-8 shadow-lg ring-1 ring-slate-200/80"
        style={{ borderTop: `6px solid ${brandColors.backgroundColor}`, ['--brand-color' as string]: brandColors.backgroundColor }}
      >
        <header className="flex flex-col items-center space-y-3 text-center">
          <PartnerBrandMark programName={programName} primaryColor={primaryColor} logoSrc={logoSrc} size="hero" />
          <div className="space-y-1">
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">{programName}</h1>
            <p className="text-xs font-medium text-slate-500">Portal do Parceiro · Acesso protegido por 2FA</p>
          </div>
          <h2 className="pt-1 text-base font-semibold text-slate-800">
            {step === 'activate' ? 'Ative a autenticação em duas etapas' : 'Entrar no Portal do Parceiro'}
          </h2>
        </header>

        {step === 'activate' && !setup && (
          <div className="space-y-3">
            <button
              className="w-full rounded-xl py-3 font-semibold shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50"
              style={brandColors}
              disabled={busy}
              onClick={enroll}
            >
              Configurar aplicativo autenticador
            </button>
            <button
              type="button"
              className="block w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              onClick={() => setStep('challenge')}
            >
              Já tenho autenticador: informar código
            </button>
          </div>
        )}

        {setup && (
          <section className="space-y-4 rounded-xl border border-slate-200/80 bg-slate-50/70 p-4">
            <p className="text-center text-sm text-slate-700">
              Escaneie o QR Code com seu autenticador ou digite o segredo manualmente.
            </p>
            {qr && (
              <div className="mx-auto flex w-fit items-center justify-center rounded-xl bg-white p-3 shadow-sm ring-1 ring-slate-200/80">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr} alt="QR Code para configurar o autenticador" width={240} height={240} className="rounded-lg" />
              </div>
            )}
            <p className="break-all rounded-lg bg-white px-3 py-2 text-center font-mono text-xs text-slate-700 ring-1 ring-slate-200/80">
              {setup.secret}
            </p>
            <p className="text-xs text-slate-600">
              Guarde os oito códigos de recuperação em um local seguro. Cada código pode ser usado uma única vez.
            </p>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              {setup.recoveryCodes.map(code => (
                <span key={code} className="rounded-lg bg-white px-2.5 py-1.5 text-center text-slate-800 ring-1 ring-slate-200/80">
                  {code}
                </span>
              ))}
            </div>
            <button
              type="button"
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(setup.recoveryCodes.join('\n'))
                } catch {
                  setError('Não foi possível copiar. Salve os códigos manualmente.')
                }
              }}
            >
              Copiar códigos
            </button>
            <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 accent-[var(--brand-color)]"
                checked={saved}
                onChange={e => setSaved(e.target.checked)}
              />
              Salvei os códigos de recuperação
            </label>
          </section>
        )}

        <form onSubmit={submit} className="space-y-4">
          {step === 'password' ? (
            <>
              <label className="block space-y-1.5 text-sm font-semibold text-slate-700">
                <span>E-mail</span>
                <input
                  className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-[var(--brand-color)] focus:ring-2 focus:ring-[var(--brand-color)]"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  maxLength={254}
                />
              </label>
              <label className="block space-y-1.5 text-sm font-semibold text-slate-700">
                <span>Senha</span>
                <input
                  className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 shadow-xs outline-none transition focus:border-[var(--brand-color)] focus:ring-2 focus:ring-[var(--brand-color)]"
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                  maxLength={128}
                />
              </label>
            </>
          ) : (
            (step === 'challenge' || setup) && (
              <label className="block space-y-1.5 text-sm font-semibold text-slate-700">
                <span>
                  {step === 'activate' ? 'Primeiro código de 6 dígitos' : 'Código do autenticador ou de recuperação'}
                </span>
                <input
                  className="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tracking-widest text-slate-900 shadow-xs outline-none transition focus:border-[var(--brand-color)] focus:ring-2 focus:ring-[var(--brand-color)]"
                  name="code"
                  autoComplete="one-time-code"
                  required
                  pattern={step === 'activate' ? '[0-9]{6}' : '([0-9]{6}|[a-f0-9]{32})'}
                  maxLength={32}
                />
              </label>
            )
          )}
          {(step !== 'activate' || setup) && (
            <button
              className="w-full rounded-xl py-3 font-semibold shadow-sm transition-opacity hover:opacity-95 disabled:opacity-50"
              style={brandColors}
              disabled={busy || (step === 'activate' && !saved)}
            >
              {busy ? 'Aguarde...' : 'Continuar'}
            </button>
          )}
        </form>

        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
            {error}
          </p>
        )}

        {step !== 'password' && (
          <button
            type="button"
            className="block w-full text-center text-xs font-medium text-slate-500 underline-offset-4 hover:text-slate-800 hover:underline"
            onClick={async () => {
              await fetch('/api/parceiro/logout', { method: 'POST' })
              router.replace('/entrar')
            }}
          >
            Sair e entrar novamente
          </button>
        )}
      </main>
    </div>
  )
}
