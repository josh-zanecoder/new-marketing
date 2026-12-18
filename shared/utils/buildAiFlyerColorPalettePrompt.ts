import type { AiFlyerBrandGuidelines } from './parseAiFlyerBrandGuidelines'

type HueFamily = 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple' | 'pink'

const HUE_FAMILIES: HueFamily[] = ['red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink']

/** Neighboring families on the color wheel (shades that read as "on brand"). */
const ADJACENT_FAMILIES: Record<HueFamily, HueFamily[]> = {
  red: ['pink', 'orange'],
  orange: ['red', 'yellow'],
  yellow: ['orange', 'green'],
  green: ['yellow', 'teal'],
  teal: ['green', 'blue'],
  blue: ['teal', 'purple'],
  purple: ['blue', 'pink'],
  pink: ['purple', 'red']
}

type ColorInfo = { name: string; family: HueFamily | null }

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const n = Number.parseInt(hex.replace('#', ''), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  if (d === 0) return { h: 0, s: 0, l }
  const s = d / (1 - Math.abs(2 * l - 1))
  let h: number
  if (max === r) h = ((g - b) / d) % 6
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s, l }
}

function hueFamily(h: number): HueFamily {
  if (h < 12 || h >= 340) return 'red'
  if (h < 45) return 'orange'
  if (h < 65) return 'yellow'
  if (h < 165) return 'green'
  if (h < 195) return 'teal'
  if (h < 255) return 'blue'
  if (h < 290) return 'purple'
  return 'pink'
}

/** Plain-language name for a hex color, so image models map it reliably. */
export function describeAiFlyerHexColor(hex: string): ColorInfo {
  const { h, s, l } = hexToHsl(hex)
  if (s < 0.15 || l > 0.97 || l < 0.08) {
    if (l > 0.93) return { name: 'white', family: null }
    if (l > 0.75) return { name: 'light gray', family: null }
    if (l > 0.4) return { name: 'gray', family: null }
    if (l > 0.12) return { name: 'charcoal', family: null }
    return { name: 'black', family: null }
  }
  const family = hueFamily(h)
  if (l > 0.85 && (family === 'orange' || family === 'yellow')) return { name: 'cream', family }
  const tone = l > 0.85 ? 'pale ' : l > 0.68 ? 'light ' : l < 0.3 ? 'dark ' : ''
  const base = family === 'orange' && l >= 0.5 && h >= 30 ? 'golden orange' : family
  return { name: `${tone}${base}`, family }
}

function formatColors(hexes: string[]): string {
  return hexes.map((hex) => `${hex} (${describeAiFlyerHexColor(hex).name})`).join(', ')
}

/** Hue families that would read as off-brand for this palette. */
export function aiFlyerOffPaletteHueFamilies(hexes: string[]): HueFamily[] {
  const present = new Set(
    hexes.map((hex) => describeAiFlyerHexColor(hex).family).filter((f): f is HueFamily => !!f)
  )
  if (!present.size) return []
  const allowed = new Set<HueFamily>(present)
  for (const family of present) for (const near of ADJACENT_FAMILIES[family]) allowed.add(near)
  return HUE_FAMILIES.filter((family) => !allowed.has(family))
}

/**
 * Strict color block for AI flyer prompts. Empty when no brand colors are set.
 */
export function buildAiFlyerColorPalettePrompt(guidelines: AiFlyerBrandGuidelines): string {
  const { primary, secondary } = guidelines.colors
  if (!primary.length && !secondary.length) return ''

  const lines = [
    'BRAND COLOR PALETTE (strict — highest priority for every design element):'
  ]
  if (primary.length) {
    lines.push(
      `- Primary colors: ${formatColors(primary)}. Use these for headlines, key words, buttons, banners, ribbons, icons, dividers, and accents.`
    )
  }
  if (secondary.length) {
    lines.push(
      `- Secondary colors: ${formatColors(secondary)}. Use these for backgrounds, panels, cards, body text, and supporting details.`
    )
  }
  if (guidelines.colorNotes) {
    lines.push(`- Color usage notes: ${guidelines.colorNotes}`)
  }
  lines.push(
    '- White, black, and neutral grays may be used for text and spacing. Photos may keep natural colors, but no graphic element, shape, button, banner, icon, or text may use a color outside this palette.'
  )
  const offPalette = aiFlyerOffPaletteHueFamilies([...primary, ...secondary])
  if (offPalette.length) {
    lines.push(
      `- Do NOT use ${offPalette.join(', ')} for any design element, background, banner, button, icon, or text.`
    )
  }
  lines.push(
    '- Reference images and the user request never override this palette: take layout ideas from references, but recolor everything to these brand colors.'
  )
  return lines.join('\n')
}

/** Short closing reminder placed after the user request. */
export function buildAiFlyerColorPaletteReminder(guidelines: AiFlyerBrandGuidelines): string {
  const hexes = [...guidelines.colors.primary, ...guidelines.colors.secondary]
  if (!hexes.length) return ''
  return `Final color check: every banner, button, headline, icon, panel, and accent must use only the brand palette (${hexes.join(', ')}) plus white/black/neutral grays. If the request mentions other colors, keep the brand palette.`
}
