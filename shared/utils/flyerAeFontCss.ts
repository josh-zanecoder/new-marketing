import { CUSTOM_MARKETING_FONT_FAMILIES } from '../customMarketingEditorOptions'
import {
  FLYER_AE_FONT_CSS_PREFIX,
  FLYER_AE_FONT_FACE_IDS,
  FLYER_AE_FONT_FACES,
  FLYER_AE_FONT_ROUTE_PREFIX,
  FLYER_AE_FONT_WEIGHT_BOLD,
  FLYER_AE_FONT_WEIGHT_REGULAR,
  type FlyerAeFont,
  type FlyerAeFontFace
} from '../constants/flyerAeFont'
import { flyerAeFontFaceFile, normalizeFlyerAeFont, resolveFlyerAeFontFace } from './flyerAeFontFace'

const TIPTAP_STACK_BY_LABEL = new Map<string, string>(
  CUSTOM_MARKETING_FONT_FAMILIES.map((font) => [font.label, font.value])
)

function faceFamilyName(face: FlyerAeFontFace): string {
  return `"${FLYER_AE_FONT_CSS_PREFIX} ${face}"`
}

/** Editor `font-family`: the bundled face the PDF embeds, then the TipTap stack while it loads. */
export function flyerAeFontCssFamily(font: unknown): string {
  const label: FlyerAeFont = normalizeFlyerAeFont(font)
  return `${faceFamilyName(resolveFlyerAeFontFace(label))}, ${TIPTAP_STACK_BY_LABEL.get(label)}`
}

function fontFaceRule(face: FlyerAeFontFace, weight: number): string {
  const url = `${FLYER_AE_FONT_ROUTE_PREFIX}/${flyerAeFontFaceFile(face, weight)}`
  return `@font-face{font-family:${faceFamilyName(face)};src:url("${url}") format("woff");font-weight:${weight};font-style:normal;font-display:swap}`
}

/** `@font-face` rules for every bundled face (regular + bold where available). */
export function buildFlyerAeFontFaceCss(): string {
  return FLYER_AE_FONT_FACE_IDS.flatMap((face) => [
    fontFaceRule(face, FLYER_AE_FONT_WEIGHT_REGULAR),
    ...(FLYER_AE_FONT_FACES[face].bold ? [fontFaceRule(face, FLYER_AE_FONT_WEIGHT_BOLD)] : [])
  ]).join('\n')
}
