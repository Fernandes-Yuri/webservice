import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { readPartnerSession } from '@/lib/partnerAuth'
import PartnerNav from '@/components/PartnerNav'
export default async function PartnerLayout({ children }: { children: React.ReactNode }) {
  const session = await readPartnerSession(new Request('https://portal.invalid', { headers: await headers() }))
  if (!session) redirect('/entrar')
  if (!session.mfaVerified) redirect('/ativar-2fa')
  return <div className="flex min-h-screen bg-slate-50"><PartnerNav /><main className="min-w-0 flex-1 p-4 sm:p-8">{children}</main></div>
}
