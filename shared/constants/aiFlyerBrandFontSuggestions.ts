import googleFontFamilies from './googleFontFamilies.json'
import { OFFICE_SYSTEM_FONTS } from './officeSystemFonts'

export type AiFlyerBrandFontGroup = { label: string; fonts: readonly string[] }

/** Google Fonts category id → dropdown heading. */
const GOOGLE_CATEGORY_LABELS: Readonly<Record<string, string>> = {
  'sans-serif': 'Google Fonts · Sans serif',
  serif: 'Google Fonts · Serif',
  display: 'Google Fonts · Display',
  handwriting: 'Google Fonts · Handwriting',
  monospace: 'Google Fonts · Monospace'
}

const GOOGLE_CATEGORY_ORDER = ['sans-serif', 'serif', 'display', 'handwriting', 'monospace'] as const

const googleByCategory = googleFontFamilies as Readonly<Record<string, readonly string[]>>

/** Grouped font picker options: Word / system fonts first, then every Google Fonts family. */
export const AI_FLYER_BRAND_FONT_GROUPS: readonly AiFlyerBrandFontGroup[] = [
  { label: 'Microsoft Office & system', fonts: OFFICE_SYSTEM_FONTS },
  ...GOOGLE_CATEGORY_ORDER.map((category) => ({
    label: GOOGLE_CATEGORY_LABELS[category] ?? category,
    fonts: googleByCategory[category] ?? []
  }))
]

/** Every suggested font name (deduped). Admins can still type any name. */
export const AI_FLYER_BRAND_FONT_SUGGESTIONS: readonly string[] = [
  ...new Set(AI_FLYER_BRAND_FONT_GROUPS.flatMap((group) => group.fonts))
]
