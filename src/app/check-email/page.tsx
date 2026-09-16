import Link from 'next/link'
import { Mail } from 'lucide-react'

export default function CheckEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-10 text-center max-w-md w-full">
        <div className="w-16 h-16 rounded-2xl bg-emerald-50 flex items-center justify-center mx-auto mb-5 text-emerald-600">
          <Mail size={48} />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">
          Verifique seu E-mail
        </h1>
        <p className="text-gray-500 text-sm mt-2 leading-relaxed mb-6">
          Enviamos um link de acesso para o seu e-mail. Por favor, verifique sua caixa de entrada (e a pasta de spam) para concluir o acesso.
        </p>
        
        <div className="space-y-4">
          <Link
            href="/"
            className="w-full inline-flex justify-center items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-lg transition"
          >
            Voltar ao Início
          </Link>

          <Link
            href="/sign-in"
            className="w-full inline-flex justify-center items-center gap-2 px-6 py-3 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 font-medium rounded-lg transition"
          >
            Não recebi o e-mail
          </Link>
        </div>
        
        <p className="text-sm text-gray-400 mt-6 leading-relaxed">
          Se você acredita que recebeu esta mensagem por engano, por favor ignore. Este serviço é exclusivo para profissionais de saúde autorizados.
        </p>
      </div>
    </div>
  )
}