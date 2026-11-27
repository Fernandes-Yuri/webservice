'use client'

import { useState } from 'react'
import { partnerBrandColors } from '@/lib/partner-brand'

export default function PartnerBrandMark({ programName, primaryColor, logoSrc }: {
  programName: string
  primaryColor?: string | null
  logoSrc?: string
}) {
  const [failedSrc, setFailedSrc] = useState<string>()
  const initials = programName.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase()

  return (
    <span aria-hidden="true" className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl font-bold" style={partnerBrandColors(primaryColor)}>
      {logoSrc && failedSrc !== logoSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoSrc} alt="" className="h-full w-full bg-white object-contain" onError={() => setFailedSrc(logoSrc)} />
      ) : initials}
    </span>
  )
}
