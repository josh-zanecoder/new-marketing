import { CUSTOM_MARKETING_FONT_FAMILIES } from '../customMarketingEditorOptions'

/** AE field fonts: the same list (and labels) as the Custom Marketing TipTap toolbar. */
export type FlyerAeFont = (typeof CUSTOM_MARKETING_FONT_FAMILIES)[number]['label']

export const FLYER_AE_FONTS: readonly FlyerAeFont[] = CUSTOM_MARKETING_FONT_FAMILIES.map(
  (font) => font.label
)

/** Same default as the TipTap toolbar (first entry, Arial). */
export const FLYER_AE_FONT_DEFAULT: FlyerAeFont = CUSTOM_MARKETING_FONT_FAMILIES[0].label

/**
 * Open-licensed (OFL) faces bundled in `server/assets/flyer-fonts/{face}-{400|700}.woff`.
 * `bold: false` = no bold file; bold placements use the regular file (editor disables faux bold).
 */
export const FLYER_AE_FONT_FACES = {
  'anton': { bold: false },
  'archivo-black': { bold: false },
  'archivo-narrow': { bold: true },
  'arimo': { bold: true },
  'cabin': { bold: true },
  'caladea': { bold: true },
  'carlito': { bold: true },
  'caveat': { bold: true },
  'cinzel': { bold: true },
  'comic-neue': { bold: true },
  'courier-prime': { bold: true },
  'cousine': { bold: true },
  'crimson-text': { bold: true },
  'dancing-script': { bold: true },
  'eb-garamond': { bold: true },
  'fira-sans': { bold: true },
  'gelasio': { bold: true },
  'jost': { bold: true },
  'libre-baskerville': { bold: true },
  'libre-franklin': { bold: true },
  'macondo': { bold: false },
  'open-sans': { bold: true },
  'playfair-display': { bold: true },
  'pt-sans': { bold: true },
  'questrial': { bold: false },
  'tenor-sans': { bold: false },
  'tinos': { bold: true }
} as const

export type FlyerAeFontFace = keyof typeof FLYER_AE_FONT_FACES

export const FLYER_AE_FONT_FACE_IDS = Object.keys(FLYER_AE_FONT_FACES) as FlyerAeFontFace[]

/**
 * TipTap font → closest bundled look-alike. Arial/Helvetica (Arimo), Times (Tinos),
 * Calibri (Carlito) and Cambria (Caladea) are metric-compatible; decorative ones are approximate.
 */
export const FLYER_AE_FONT_FACE_BY_FONT: Record<FlyerAeFont, FlyerAeFontFace> = {
  'Arial': 'arimo',
  'Arial Black': 'archivo-black',
  'Arial Narrow': 'archivo-narrow',
  'Helvetica': 'arimo',
  'Helvetica Neue': 'arimo',
  'Verdana': 'open-sans',
  'Tahoma': 'pt-sans',
  'Trebuchet MS': 'fira-sans',
  'Geneva': 'open-sans',
  'Calibri': 'carlito',
  'Candara': 'carlito',
  'Segoe UI': 'open-sans',
  'Optima': 'tenor-sans',
  'Franklin Gothic': 'libre-franklin',
  'Gill Sans': 'cabin',
  'Century Gothic': 'questrial',
  'Futura': 'jost',
  'Georgia': 'gelasio',
  'Times New Roman': 'tinos',
  'Times': 'tinos',
  'Palatino': 'crimson-text',
  'Book Antiqua': 'crimson-text',
  'Garamond': 'eb-garamond',
  'Baskerville': 'libre-baskerville',
  'Cambria': 'caladea',
  'Constantia': 'caladea',
  'Didot': 'playfair-display',
  'Hoefler Text': 'eb-garamond',
  'Courier New': 'courier-prime',
  'Courier': 'courier-prime',
  'Lucida Console': 'cousine',
  'Monaco': 'cousine',
  'Consolas': 'cousine',
  'Menlo': 'cousine',
  'Comic Sans MS': 'comic-neue',
  'Brush Script MT': 'dancing-script',
  'Papyrus': 'macondo',
  'Impact': 'anton',
  'Copperplate': 'cinzel',
  'Lucida Handwriting': 'caveat'
}

/** Font ids saved before the TipTap list existed (Modern / Classic / Typewriter). */
export const FLYER_AE_LEGACY_FONTS: Readonly<Record<string, FlyerAeFont>> = {
  sans: 'Helvetica',
  serif: 'Times New Roman',
  mono: 'Courier New'
}

export const FLYER_AE_FONT_WEIGHT_REGULAR = 400 as const
export const FLYER_AE_FONT_WEIGHT_BOLD = 700 as const
export const FLYER_AE_FONT_FILE_EXTENSION = '.woff' as const

/** Nitro server-asset folder (`server/assets/flyer-fonts`) and public route serving it. */
export const FLYER_AE_FONT_ASSET_DIR = 'flyer-fonts' as const
export const FLYER_AE_FONT_ROUTE_PREFIX = '/flyer-fonts' as const
export const FLYER_AE_FONT_CACHE_CONTROL = 'public, max-age=31536000, immutable' as const
export const FLYER_AE_FONT_MIME = 'font/woff' as const

/** `@font-face` family prefix so editor previews use the exact files the PDF embeds. */
export const FLYER_AE_FONT_CSS_PREFIX = 'FlyerAe' as const

/** Picker groups, from the generic family at the end of each TipTap CSS stack. */
export const FLYER_AE_FONT_GROUP_SANS = 'sans' as const
export const FLYER_AE_FONT_GROUP_SERIF = 'serif' as const
export const FLYER_AE_FONT_GROUP_MONO = 'mono' as const
export const FLYER_AE_FONT_GROUP_DISPLAY = 'display' as const

export const FLYER_AE_FONT_GROUPS = [
  FLYER_AE_FONT_GROUP_SANS,
  FLYER_AE_FONT_GROUP_SERIF,
  FLYER_AE_FONT_GROUP_MONO,
  FLYER_AE_FONT_GROUP_DISPLAY
] as const

export type FlyerAeFontGroup = (typeof FLYER_AE_FONT_GROUPS)[number]

export const FLYER_AE_FONT_GROUP_LABELS: Record<FlyerAeFontGroup, string> = {
  [FLYER_AE_FONT_GROUP_SANS]: 'Sans serif',
  [FLYER_AE_FONT_GROUP_SERIF]: 'Serif',
  [FLYER_AE_FONT_GROUP_MONO]: 'Monospace',
  [FLYER_AE_FONT_GROUP_DISPLAY]: 'Script & display'
}

/** −/+ button step for the text size control (PDF points). */
export const FLYER_AE_FONT_SIZE_STEP = 1 as const
