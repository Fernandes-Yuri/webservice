'use client'

/**
 * PartnerBrandProvider — dona da identidade visual do portal do parceiro.
 *
 * Recebe a marca resolvida no servidor (layout do parceiro) e mantém o
 * estado reativo no cliente. Injetar os tokens como variáveis CSS no
 * container raiz permite que TODA a interface acompanhe a troca de cor em
 * tempo real — inclusive durante o preview no Estúdio White-Label, sem F5.
 *
 * O layout passa uma `key` derivada da marca persistida: quando a clínica
 * salva (ou o servidor re-renderiza), o provider remonta com os valores
 * novos; durante o preview não há remontagem e o estado local manda.
 *
 * `document.title` também é derivado daqui, então o nome da clínica aparece
 * instantaneamente na aba do navegador quando o programa é renomeado.
 */

import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { partnerBrandCssVars } from '@/lib/partner-brand'

export interface PartnerBrandState {
  programName: string
  primaryColor: string | null
  logoSrc?: string
  portalSlug: string
}

export interface PartnerBrandContextValue {
  brand: PartnerBrandState
  programName: string
  primaryColor: string | null
  logoSrc?: string
  portalSlug: string
  cssVars: Record<string, string>
  /** Aplica um patch de marca (usado pelo preview do Estúdio White-Label). */
  setBrand: (patch: Partial<PartnerBrandState>) => void
  /** Restaura a marca persistida (descarta preview não salvo). */
  resetBrand: () => void
}

const PartnerBrandContext = createContext<PartnerBrandContextValue | null>(null)

/**
 * Acessa a marca do portal. Retorna `null` quando usado fora do provider
 * (ex.: testes de componente isolados) em vez de lançar — componentes como a
 * sidebar caem no fallback das próprias props.
 */
export function usePartnerBrand(): PartnerBrandContextValue | null {
  return useContext(PartnerBrandContext)
}

export default function PartnerBrandProvider({
  initial,
  children,
}: {
  initial: PartnerBrandState
  children: React.ReactNode
}) {
  // `initial` é a marca persistida no servidor neste mount. O layout usa
  // key=<marca> para forçar remount quando ela muda de verdade.
  const [persisted] = useState<PartnerBrandState>(initial)
  const [brand, setBrandState] = useState<PartnerBrandState>(initial)

  const setBrand = useCallback((patch: Partial<PartnerBrandState>) => {
    setBrandState((current) => ({
      programName: patch.programName ?? current.programName,
      primaryColor: patch.primaryColor !== undefined ? patch.primaryColor : current.primaryColor,
      logoSrc: patch.logoSrc !== undefined ? patch.logoSrc : current.logoSrc,
      portalSlug: patch.portalSlug ?? current.portalSlug,
    }))
  }, [])

  const resetBrand = useCallback(() => {
    setBrandState(persisted)
  }, [persisted])

  // Título da aba reflete a clínica em tempo real (inclusive no preview).
  useEffect(() => {
    const name = brand.programName?.trim()
    if (typeof document === 'undefined' || !name) return
    document.title = `${name} — Portal do Parceiro`

    // theme-color ajuda o navegador móvel a acompanhar a marca.
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta instanceof HTMLMetaElement && brand.primaryColor) {
      meta.content = brand.primaryColor
    }
  }, [brand.programName, brand.primaryColor])

  const cssVars = partnerBrandCssVars(brand.primaryColor)
  const value: PartnerBrandContextValue = {
    brand,
    programName: brand.programName,
    primaryColor: brand.primaryColor,
    logoSrc: brand.logoSrc,
    portalSlug: brand.portalSlug,
    cssVars,
    setBrand,
    resetBrand,
  }

  return (
    <PartnerBrandContext.Provider value={value}>
      <div
        data-partner-brand=""
        style={cssVars as React.CSSProperties}
        className="min-h-screen"
      >
        {children}
      </div>
    </PartnerBrandContext.Provider>
  )
}
