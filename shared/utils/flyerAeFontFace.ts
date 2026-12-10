import {
  FLYER_AE_FONT_DEFAULT,
  FLYER_AE_FONT_FACE_BY_FONT,
  FLYER_AE_FONT_FACE_IDS,
  FLYER_AE_FONT_FACES,
  FLYER_AE_FONT_FILE_EXTENSION,
  FLYER_AE_FONT_WEIGHT_BOLD,
  FLYER_AE_FONT_WEIGHT_REGULAR,
  FLYER_AE_FONTS,
  FLYER_AE_LEGACY_FONTS,
  type FlyerAeFont,
  type FlyerAeFontFace
} from '../constants/flyerAeFont'

const FONT_SET = new Set<string>(FLYER_AE_FONTS)

/** A TipTap font label; legacy ids map to their closest label, anything else → default. */
export function normalizeFlyerAeFont(value: unknown): FlyerAeFont {
  if (typeof value !== 'string') return FLYER_AE_FONT_DEFAULT
  if (FONT_SET.has(value)) return value as FlyerAeFont
  return FLYER_AE_LEGACY_FONTS[value] ?? FLYER_AE_FONT_DEFAULT
}

export function resolveFlyerAeFontFace(font: unknown): FlyerAeFontFace {
  return FLYER_AE_FONT_FACE_BY_FONT[normalizeFlyerAeFont(font)]
}

/** Weight actually available for the face (faces without a bold file fall back to regular). */
export function flyerAeFontFaceWeight(face: FlyerAeFontFace, bold: boolean): number {
  return bold && FLYER_AE_FONT_FACES[face].bold
    ? FLYER_AE_FONT_WEIGHT_BOLD
    : FLYER_AE_FONT_WEIGHT_REGULAR
}

export function flyerAeFontFaceFile(face: FlyerAeFontFace, weight: number): string {
  return `${face}-${weight}${FLYER_AE_FONT_FILE_EXTENSION}`
}

/** Bundled font file the PDF embeds for a placement's font + weight. */
export function flyerAeFontFileFor(font: unknown, bold: boolean): string {
  const face = resolveFlyerAeFontFace(font)
  return flyerAeFontFaceFile(face, flyerAeFontFaceWeight(face, bold))
}

/** Every bundled file name (allowlist for the public font route). */
export const FLYER_AE_FONT_FILES: ReadonlySet<string> = new Set(
  FLYER_AE_FONT_FACE_IDS.flatMap((face) => [
    flyerAeFontFaceFile(face, FLYER_AE_FONT_WEIGHT_REGULAR),
    ...(FLYER_AE_FONT_FACES[face].bold
      ? [flyerAeFontFaceFile(face, FLYER_AE_FONT_WEIGHT_BOLD)]
      : [])
  ])
)

export function isFlyerAeFontFile(name: unknown): name is string {
  return typeof name === 'string' && FLYER_AE_FONT_FILES.has(name)
}
