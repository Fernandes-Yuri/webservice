/**
 * Identidade visual white-label do portal do parceiro.
 *
 * Fonte única dos tokens de marca: qualquer clínica pode escolher sua
 * `primaryColor` no Estúdio White-Label e todo o portal (sidebar, botões,
 * cards, foco de inputs, badges e título da aba) deriva dela.
 *
 * O contrato é entregue como variáveis CSS (`--partner-*`) para que a
 * mudança de cor seja instantânea no navegador — sem rebuild, sem F5 e
 * sem duplicar paleta em cada componente.
 */

/** Cor neutra usada quando a clínica ainda não escolheu uma cor válida. */
const NEUTRAL_PRIMARY = '#475569'

const HEX_PATTERN = /^#[0-9a-f]{6}$/i

/** Limiar de luminância relativa (WCAG) para escolher texto preto ou branco. */
const CONTRAST_THRESHOLD = 0.179

export interface PartnerBrandPalette {
  /** Cor primária da clínica (hex maiúsculo). */
  primary: string
  /** Cor de texto/ícone sobre a cor primária, com contraste WCAG AA. */
  primaryFg: string
  /** Variação para hover (derivada, reage a mudanças de --partner-primary). */
  primaryHover: string
  /** Fundo suave de destaque. */
  primarySoft: string
  /** Borda suave derivada da marca. */
  primaryBorder: string
  /** Anel de foco derivado da marca. */
  primaryRing: string
}

/**
 * Normaliza a cor recebida do gateway. Qualquer valor fora de `#RRGGBB`
 * cai no neutro — nunca propagamos cor arbitrária/inválida para o CSS.
 */
export function sanitizePrimaryColor(primaryColor?: string | null): string {
  return primaryColor && HEX_PATTERN.test(primaryColor)
    ? primaryColor.toUpperCase()
    : NEUTRAL_PRIMARY
}

function relativeLuminance(hex: string): number {
  const channels = [1, 3, 5].map((offset) => {
    const srgb = parseInt(hex.slice(offset, offset + 2), 16) / 255
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

/**
 * Compatibilidade: retorna `{ backgroundColor, color }` para uso em
 * `style` inline (login/2FA, que renderizam antes do provider do portal).
 */
export function partnerBrandColors(primaryColor?: string | null): {
  backgroundColor: string
  color: string
} {
  const backgroundColor = sanitizePrimaryColor(primaryColor)
  const color = relativeLuminance(backgroundColor) > CONTRAST_THRESHOLD ? '#000000' : '#FFFFFF'
  return { backgroundColor, color }
}

/**
 * Paleta completa de marca. As variações derivadas usam `color-mix` sobre
 * `var(--partner-primary)` de propósito: se a clínica trocar a cor em tempo
 * real, soft/border/ring/hover acompanham sem novo cálculo no React.
 */
export function partnerBrandPalette(primaryColor?: string | null): PartnerBrandPalette {
  const { backgroundColor, color } = partnerBrandColors(primaryColor)
  return {
    primary: backgroundColor,
    primaryFg: color,
    primaryHover: 'color-mix(in srgb, var(--partner-primary) 86%, #000000)',
    primarySoft: 'color-mix(in srgb, var(--partner-primary) 10%, #ffffff)',
    primaryBorder: 'color-mix(in srgb, var(--partner-primary) 32%, #ffffff)',
    primaryRing: 'color-mix(in srgb, var(--partner-primary) 45%, #ffffff)',
  }
}

/** Nomes canônicos das variáveis CSS de marca injetadas no portal. */
export const PARTNER_BRAND_CSS_VARIABLES = [
  '--partner-primary',
  '--partner-primary-fg',
  '--partner-primary-hover',
  '--partner-primary-soft',
  '--partner-primary-border',
  '--partner-primary-ring',
] as const

/**
 * Tokens de marca prontos para um `style` inline no container raiz do
 * portal. O navegador resolve `var(--partner-primary)` em cascata, então os
 * derivados acompanham qualquer troca de cor.
 */
export function partnerBrandCssVars(primaryColor?: string | null): Record<string, string> {
  const palette = partnerBrandPalette(primaryColor)
  return {
    '--partner-primary': palette.primary,
    '--partner-primary-fg': palette.primaryFg,
    '--partner-primary-hover': palette.primaryHover,
    '--partner-primary-soft': palette.primarySoft,
    '--partner-primary-border': palette.primaryBorder,
    '--partner-primary-ring': palette.primaryRing,
  }
}
