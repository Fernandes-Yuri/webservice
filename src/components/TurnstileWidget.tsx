'use client'

import { useEffect, useRef } from 'react'

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string
      remove: (id: string) => void
      reset: (id: string) => void
    }
  }
}

interface Props {
  siteKey: string | undefined
  onToken: (token: string | null) => void
}

/**
 * Widget Cloudflare Turnstile (modo Managed = invisível na maioria das vezes).
 * Sem siteKey (dev local) não renderiza nada e o backend libera.
 */
export default function TurnstileWidget({ siteKey, onToken }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const cbRef = useRef(onToken)

  // Atualiza o ref num effect, nunca durante o render (react-hooks/refs).
  // O effect do widget só depende de siteKey — sem isto, o callback
  // capturado lá seria a versão stale do primeiro render.
  useEffect(() => {
    cbRef.current = onToken
  }, [onToken])

  useEffect(() => {
    if (!siteKey) return
    let widgetId: string | null = null
    let cancelled = false

    const render = () => {
      if (cancelled || !ref.current || !window.turnstile) return
      try {
        if (widgetId) window.turnstile.remove(widgetId)
      } catch {
        /* ignore */
      }
      widgetId = window.turnstile.render(ref.current, {
        sitekey: siteKey,
        callback: (t: string) => cbRef.current(t),
        'expired-callback': () => cbRef.current(null),
        'error-callback': () => cbRef.current(null),
      })
    }

    if (window.turnstile) {
      render()
    } else {
      const s = document.createElement('script')
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'
      s.async = true
      s.defer = true
      s.onload = render
      // AUD-WS(B): marca para poder remover — antes cada (re)montagem
      // injetava mais uma <script> no <head> e nenhuma saia.
      s.dataset.turnstileLoader = '1'
      document.head.appendChild(s)
    }

    return () => {
      cancelled = true
      // AUD-WS(B): o cleanup anterior so setava uma flag — o widget
      // renderizado e a <script> injetada ficavam orfaos no DOM.
      if (widgetId) {
        try {
          window.turnstile?.remove(widgetId)
        } catch {
          /* ignore */
        }
        widgetId = null
      }
      const loader = document.querySelector('script[data-turnstile-loader]')
      if (loader && loader.parentNode) loader.parentNode.removeChild(loader)
    }
  }, [siteKey])

  if (!siteKey) return null
  return <div ref={ref} className="flex justify-center" />
}
