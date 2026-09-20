'use client'

import Link from 'next/link'

// AUD-WS01: o App Router passa a prop `reset` (nao `resetProps`). O nome antigo
// fazia o unico botao de recuperacao lancar TypeError em cima do erro original.
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">
          Algo deu errado
        </h1>
        <p className="text-gray-600 mb-6">
          Pedimos desculpas pelo transtorno. Nossa equipe já foi notificada.
        </p>
        
        <div className="space-y-4">
          <button 
            onClick={() => reset()}
            className="inline-block px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition"
          >
            Tentar novamente
          </button>
          
          <Link 
            href="/"
            className="inline-block px-6 py-3 bg-gray-600 text-white font-medium rounded-lg hover:bg-gray-700 transition"
          >
            Voltar ao início
          </Link>
        </div>
        
        {/* In development, show error details */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mt-8 pt-4 border-t border-gray-200">
            <h2 className="text-lg font-semibold text-gray-900 mb-2">
              Error Details (Development Only)
            </h2>
            <pre className="text-left text-xs text-red-600 bg-red-50 p-3 rounded overflow-auto">
              {error.message}
              {error.digest && (
                <div className="mt-2">
                  <code className="text-gray-500">Digest: {error.digest}</code>
                </div>
              )}
            </pre>
          </div>
        )}
      </div>
    </div>
  )
}