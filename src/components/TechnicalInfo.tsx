'use client'

import { Info } from 'lucide-react'
import type { ReactNode } from 'react'

export default function TechnicalInfo({
  title = 'Detalhes de segurança',
  children,
  className = '',
}: {
  title?: string
  children: ReactNode
  className?: string
}) {
  return (
    <details className={`group inline-block align-middle ${className}`}>
      <summary
        className="ml-1 inline-flex h-5 w-5 cursor-pointer list-none items-center justify-center rounded-full border border-slate-300 bg-white text-slate-500 transition hover:border-[var(--partner-primary-border)] hover:text-[var(--partner-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--partner-primary-ring)] [&::-webkit-details-marker]:hidden"
        aria-label={`Mostrar ${title.toLowerCase()}`}
        title={title}
      >
        <Info size={13} aria-hidden="true" />
      </summary>
      <div className="mt-2 max-w-xl rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-normal leading-relaxed text-slate-600 shadow-sm">
        <strong className="block text-slate-800">{title}</strong>
        <div className="mt-1">{children}</div>
      </div>
    </details>
  )
}
