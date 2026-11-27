'use client'

import { useState } from 'react'
import { partnerBrandColors } from '@/lib/partner-brand'

export default function PartnerBrandMark({ programName, primaryColor, logoSrc, size = 'sm' }: {
  programName: string
  primaryColor?: string | null
  logoSrc?: string
  size?: 'sm' | 'md' | 'hero'
}) {
  const [failedSrc, setFailedSrc] = useState<string>()
  const initials = programName.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()
  const hasLogo = Boolean(logoSrc && failedSrc !== logoSrc)
  const sizeClass = size === 'hero'
    ? 'h-24 w-24 rounded-2xl text-2xl shadow-md ring-1 ring-slate-200/80'
    : size === 'md'
      ? 'h-14 w-14 rounded-xl text-base shadow-sm ring-1 ring-slate-200/80'
      : 'h-12 w-12 rounded-xl text-sm'

  return (
    <span
      aria-hidden="true"
      className={`relative flex shrink-0 items-center justify-center overflow-hidden font-bold ${sizeClass} ${hasLogo ? 'bg-white' : ''}`}
      style={hasLogo ? undefined : partnerBrandColors(primaryColor)}
    >
      {hasLogo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={logoSrc}
          alt=""
          className={`h-full w-full bg-white object-contain ${size === 'hero' ? 'p-2' : 'p-1.5'}`}
          onError={() => setFailedSrc(logoSrc)}
        />
      ) : initials}
    </span>
  )
}
