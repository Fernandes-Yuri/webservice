import Link from 'next/link'
import { ShieldOff, LogIn } from 'lucide-react'

export default function UnauthorizedPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-10 text-center max-w-md w-full">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-5 text-emerald-600">
          <ShieldOff size={48} />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">
          Acesso Não Autorizado
        </h1>
        <p className="text-gray-500 text-sm mt-2 leading-relaxed">
          Você não possui permissão para acessar o Painel Administrativo BragaSaúde. Entre em contato com o administrador para solicitar acesso.
        </p>
        <Link
          href="/sign-in"
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg transition"
        >
          <LogIn size={20} />
          Entrar com outra conta
        </Link>
      </div>
    </div>
  )
}
