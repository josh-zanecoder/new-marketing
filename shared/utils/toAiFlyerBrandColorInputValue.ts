import { AI_FLYER_BRAND_HEX_COLOR_RE } from '../constants/aiFlyerBrandGuidelines'

const COLOR_INPUT_FALLBACK = '#000000'

/** Native `<input type="color">` only accepts `#rrggbb`; expand `#rgb` and fall back for partial text. */
export function toAiFlyerBrandColorInputValue(value: string): string {
  const hex = value.trim()
  if (!AI_FLYER_BRAND_HEX_COLOR_RE.test(hex)) return COLOR_INPUT_FALLBACK
  const digits = hex.slice(1).toLowerCase()
  if (digits.length === 3) {
    return `#${digits
      .split('')
      .map((d) => d + d)
      .join('')}`
  }
  return `#${digits}`
}
