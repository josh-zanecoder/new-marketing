import {
  AI_FLYER_BRAND_COLORS_PRIMARY_MAX,
  AI_FLYER_BRAND_COLORS_SECONDARY_MAX,
  AI_FLYER_BRAND_COLOR_NOTES_MAX_LENGTH,
  AI_FLYER_BRAND_COMPLIANCE_MAX_LENGTH,
  AI_FLYER_BRAND_FONTS_MAX,
  AI_FLYER_BRAND_FONT_NAME_MAX_LENGTH,
  AI_FLYER_BRAND_HEX_COLOR_RE,
  AI_FLYER_BRAND_NAME_MAX_LENGTH,
  AI_FLYER_BRAND_REFERENCE_FLYER_IDS_MAX,
  AI_FLYER_BRAND_REFERENCE_FLYER_ID_MAX_LENGTH
} from '../constants/aiFlyerBrandGuidelines'
import { hasAiFlyerComplianceFooterContent } from './aiFlyerComplianceFooterRow'
import {
  parseAiFlyerBrandLogo,
  type AiFlyerBrandLogo
} from './parseAiFlyerBrandLogo'
import {
  emptyAiFlyerComplianceFooter,
  parseAiFlyerComplianceFooter,
  type AiFlyerComplianceFooter
} from './parseAiFlyerComplianceFooter'

export type { AiFlyerBrandLogo, AiFlyerComplianceFooter }

export type AiFlyerBrandGuidelines = {
  /** Company / brand title used on AI flyers. */
  brandName: string
  fonts: string[]
  colors: {
    primary: string[]
    secondary: string[]
  }
  colorNotes: string
  complianceWording: string
  referenceFlyerIds: string[]
  /** First-class brand logo; attached on every AI generate when set. */
  logo: AiFlyerBrandLogo | null
  /**
   * Compliance footer row (image left, label middle, NMLS right).
   * Stamped on generate when the compliance-assets tenant flag is on.
   */
  footer: AiFlyerComplianceFooter
}

export function emptyAiFlyerBrandGuidelines(): AiFlyerBrandGuidelines {
  return {
    brandName: '',
    fonts: [],
    colors: { primary: [], secondary: [] },
    colorNotes: '',
    complianceWording: '',
    referenceFlyerIds: [],
    logo: null,
    footer: emptyAiFlyerComplianceFooter()
  }
}

function uniqueTrimmedStrings(
  raw: unknown,
  maxItems: number,
  maxLen: number
): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  const seen = new Set<string>()
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim().slice(0, maxLen)
    if (!trimmed) continue
    const key = trimmed.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(trimmed)
    if (out.length >= maxItems) break
  }
  return out
}

function normalizeHexColors(raw: unknown, maxItems: number): string[] {
  const items = uniqueTrimmedStrings(raw, maxItems, 7)
  return items
    .filter((c) => AI_FLYER_BRAND_HEX_COLOR_RE.test(c))
    .map((c) => c.toUpperCase())
}

/**
 * Parse stored or API brand guidelines. Missing/invalid → empty structure.
 * Never injects a default tenant brand.
 */
export function parseAiFlyerBrandGuidelines(raw: unknown): AiFlyerBrandGuidelines {
  if (!raw || typeof raw !== 'object') return emptyAiFlyerBrandGuidelines()
  const obj = raw as Record<string, unknown>
  const colorsRaw =
    obj.colors && typeof obj.colors === 'object'
      ? (obj.colors as Record<string, unknown>)
      : {}

  const brandNameRaw =
    typeof obj.brandName === 'string'
      ? obj.brandName
      : typeof obj.companyName === 'string'
        ? obj.companyName
        : typeof obj.title === 'string'
          ? obj.title
          : ''
  const brandName =
    typeof brandNameRaw === 'string'
      ? brandNameRaw.trim().slice(0, AI_FLYER_BRAND_NAME_MAX_LENGTH)
      : ''
  const colorNotes =
    typeof obj.colorNotes === 'string'
      ? obj.colorNotes.trim().slice(0, AI_FLYER_BRAND_COLOR_NOTES_MAX_LENGTH)
      : ''
  const complianceWording =
    typeof obj.complianceWording === 'string'
      ? obj.complianceWording.trim().slice(0, AI_FLYER_BRAND_COMPLIANCE_MAX_LENGTH)
      : ''

  return {
    brandName,
    fonts: uniqueTrimmedStrings(
      obj.fonts,
      AI_FLYER_BRAND_FONTS_MAX,
      AI_FLYER_BRAND_FONT_NAME_MAX_LENGTH
    ),
    colors: {
      primary: normalizeHexColors(colorsRaw.primary, AI_FLYER_BRAND_COLORS_PRIMARY_MAX),
      secondary: normalizeHexColors(
        colorsRaw.secondary,
        AI_FLYER_BRAND_COLORS_SECONDARY_MAX
      )
    },
    colorNotes,
    complianceWording,
    referenceFlyerIds: uniqueTrimmedStrings(
      obj.referenceFlyerIds,
      AI_FLYER_BRAND_REFERENCE_FLYER_IDS_MAX,
      AI_FLYER_BRAND_REFERENCE_FLYER_ID_MAX_LENGTH
    ),
    logo: parseAiFlyerBrandLogo(obj.logo),
    footer: parseAiFlyerComplianceFooter(obj.footer)
  }
}

/** True when any guideline field is set (admin “configured” badge). */
export function isAiFlyerBrandGuidelinesConfigured(
  guidelines: AiFlyerBrandGuidelines
): boolean {
  return (
    Boolean(guidelines.brandName) ||
    guidelines.fonts.length > 0 ||
    guidelines.colors.primary.length > 0 ||
    guidelines.colors.secondary.length > 0 ||
    Boolean(guidelines.colorNotes) ||
    Boolean(guidelines.complianceWording) ||
    guidelines.referenceFlyerIds.length > 0 ||
    Boolean(guidelines.logo) ||
    hasAiFlyerComplianceFooterContent(guidelines.footer)
  )
}

/** Split admin textarea (newline or comma) into string list. */
export function splitAiFlyerBrandListInput(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/** Join list for admin textarea display. */
export function joinAiFlyerBrandListInput(items: string[]): string {
  return items.join('\n')
}
