'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import QRCode from 'qrcode'
import PartnerBrandMark from '@/components/PartnerBrandMark'
import { partnerBrandColors } from '@/lib/partner-brand'

type Setup = { secret: string; otpauthUri: string; recoveryCodes: string[] }
export default function PartnerLogin({ programName, primaryColor, logoSrc, activation = false }: { programName: string; primaryColor?: string; logoSrc?: string; activation?: boolean }) {
  const router = useRouter()
  const [step, setStep] = useState(activation ? 'activate' : 'password')
  const [setup, setSetup] = useState<Setup | null>(null)
  const [qr, setQr] = useState('')
  const [saved, setSaved] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function send(action: string, body: object) {
    const res = await fetch(`/api/parceiro/mfa/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const data = await res.json()
    if (!res.ok) throw new Error(data.detail || 'Falha ao autenticar.')
    return data
  }
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError('')
    const form = new FormData(event.currentTarget)
    try {
      if (step === 'password') {
        const data = await send('login-step1', { email: form.get('email'), password: form.get('password') })
        event.currentTarget?.reset()
        if (data.status === 'MFA_SETUP_REQUIRED') router.replace('/ativar-2fa')
        else setStep('challenge')
      } else {
        await send(step === 'activate' ? 'confirm' : 'login-step2', { code: form.get('code'), saved })
        router.replace('/parceiro')
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha ao autenticar.') }
    finally { setBusy(false) }
  }
  async function enroll() {
    setBusy(true); setError('')
    try { const data = await send('setup', {}); setSetup(data); setQr(await QRCode.toDataURL(data.otpauthUri)) }
    catch (e) { setError(e instanceof Error ? e.message : 'Falha ao ativar.') }
    finally { setBusy(false) }
  }
  const brandColors = partnerBrandColors(primaryColor)
  return <main className="m-auto w-full max-w-lg space-y-5 rounded-xl bg-white p-8 shadow" style={{ borderTop: `6px solid ${brandColors.backgroundColor}` }}>
    <div className="flex items-center gap-3">
      <PartnerBrandMark programName={programName} primaryColor={primaryColor} logoSrc={logoSrc} />
      <h1 className="text-2xl font-bold">{programName}</h1>
    </div>
    <h2>{step === 'activate' ? 'Ative a autenticação em duas etapas' : 'Entrar no Portal do Parceiro'}</h2>
    {step === 'activate' && !setup && <div className="space-y-3"><button className="rounded px-4 py-2 disabled:opacity-50" style={brandColors} disabled={busy} onClick={enroll}>Configurar aplicativo autenticador</button><button className="block" onClick={() => setStep('challenge')}>Já tenho autenticador: informar código</button></div>}
    {setup && <section className="space-y-3">
      <p>Escaneie o QR Code com seu autenticador ou digite o segredo manualmente.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {qr && <img src={qr} alt="QR Code para configurar o autenticador" width={240} height={240} />}
      <p className="break-all font-mono">{setup.secret}</p>
      <p>Guarde os oito códigos de recuperação em um local seguro. Cada código pode ser usado uma única vez.</p>
      <pre className="overflow-auto text-sm">{setup.recoveryCodes.join('\n')}</pre>
      <button type="button" onClick={async () => { try { await navigator.clipboard.writeText(setup.recoveryCodes.join('\n')) } catch { setError('Não foi possível copiar. Salve os códigos manualmente.') } }}>Copiar códigos</button>
      <label className="block"><input type="checkbox" checked={saved} onChange={e => setSaved(e.target.checked)} /> Salvei os códigos de recuperação</label>
    </section>}
    <form onSubmit={submit} className="space-y-4">
      {step === 'password' ? <>
        <label className="block">E-mail<input className="block w-full rounded border p-2" name="email" type="email" autoComplete="username" required maxLength={254} /></label>
        <label className="block">Senha<input className="block w-full rounded border p-2" name="password" type="password" autoComplete="current-password" required maxLength={128} /></label>
      </> : (step === 'challenge' || setup) && <label className="block">{step === 'activate' ? 'Primeiro código de 6 dígitos' : 'Código do autenticador ou de recuperação'}<input className="block w-full rounded border p-2" name="code" autoComplete="one-time-code" required pattern={step === 'activate' ? '[0-9]{6}' : '([0-9]{6}|[a-f0-9]{32})'} maxLength={32} /></label>}
      {(step !== 'activate' || setup) && <button className="rounded px-4 py-2 disabled:opacity-50" style={brandColors} disabled={busy || (step === 'activate' && !saved)}>{busy ? 'Aguarde...' : 'Continuar'}</button>}
    </form>
    {error && <p role="alert">{error}</p>}
    {step !== 'password' && <button onClick={async () => { await fetch('/api/parceiro/logout', { method: 'POST' }); sessionStorage.removeItem('braga_partner_e2ee_jwk_v1'); router.replace('/entrar') }}>Sair e entrar novamente</button>}
  </main>
}
