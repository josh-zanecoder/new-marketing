export type AiFlyerLogoVertical = 'top' | 'middle' | 'bottom'
export type AiFlyerLogoHorizontal = 'left' | 'center' | 'right'
export type AiFlyerLogoPosition = `${AiFlyerLogoVertical}-${AiFlyerLogoHorizontal}`

export const AI_FLYER_LOGO_VERTICALS: readonly AiFlyerLogoVertical[] = ['top', 'middle', 'bottom']
export const AI_FLYER_LOGO_HORIZONTALS: readonly AiFlyerLogoHorizontal[] = ['left', 'center', 'right']

export const AI_FLYER_LOGO_POSITIONS: readonly AiFlyerLogoPosition[] = AI_FLYER_LOGO_VERTICALS.flatMap(
  (v) => AI_FLYER_LOGO_HORIZONTALS.map((h) => `${v}-${h}` as AiFlyerLogoPosition)
)

export const AI_FLYER_LOGO_POSITION_DEFAULT: AiFlyerLogoPosition = 'top-left'

/** Plain-language area name used in the AI prompt. */
export const AI_FLYER_LOGO_POSITION_PROMPT_LABEL: Record<AiFlyerLogoPosition, string> = {
  'top-left': 'top-left corner',
  'top-center': 'top center',
  'top-right': 'top-right corner',
  'middle-left': 'middle of the left side',
  'middle-center': 'center of the flyer',
  'middle-right': 'middle of the right side',
  'bottom-left': 'bottom-left, just above the footer',
  'bottom-center': 'bottom center, just above the footer',
  'bottom-right': 'bottom-right, just above the footer'
}

export function parseAiFlyerLogoPosition(raw: unknown): AiFlyerLogoPosition | null {
  return typeof raw === 'string' && (AI_FLYER_LOGO_POSITIONS as readonly string[]).includes(raw)
    ? (raw as AiFlyerLogoPosition)
    : null
}

export function splitAiFlyerLogoPosition(position: AiFlyerLogoPosition): {
  vertical: AiFlyerLogoVertical
  horizontal: AiFlyerLogoHorizontal
} {
  const [vertical, horizontal] = position.split('-') as [AiFlyerLogoVertical, AiFlyerLogoHorizontal]
  return { vertical, horizontal }
}
