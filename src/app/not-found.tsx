import Link from 'next/link'
import { SearchX } from 'lucide-react'

export default function NotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-10 text-center max-w-md w-full">
        <div className="w-16 h-16 rounded-2xl bg-gray-100 flex items-center justify-center mx-auto mb-5 text-gray-500">
          <SearchX size={48} />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">
          Página não encontrada
        </h1>
        <p className="text-gray-500 text-sm mt-2 leading-relaxed">
          A página que você está procurando não existe ou foi movida.
        </p>
        <Link
          href="/dashboard"
          className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-gray-600 hover:bg-gray-700 text-white font-medium rounded-lg transition"
        >
          Voltar ao Início
        </Link>
      </div>
    </div>
  )
}
