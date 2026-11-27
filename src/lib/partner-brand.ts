export function partnerBrandColors(primaryColor?: string | null) {
  const backgroundColor = primaryColor && /^#[0-9a-f]{6}$/i.test(primaryColor)
    ? primaryColor
    : '#475569'
  const channels = [1, 3, 5].map(offset => {
    const srgb = parseInt(backgroundColor.slice(offset, offset + 2), 16) / 255
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
  const color = luminance > Math.sqrt(0.0525) - 0.05 ? '#000000' : '#FFFFFF'
  return { backgroundColor, color }
}
