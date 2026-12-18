import {
  AI_FLYER_LOGO_POSITION_DEFAULT,
  splitAiFlyerLogoPosition,
  type AiFlyerLogoHorizontal,
  type AiFlyerLogoPosition,
  type AiFlyerLogoVertical
} from '../constants/aiFlyerLogoPosition'

export type AiFlyerLogoPlacementRequest = {
  vertical?: AiFlyerLogoVertical
  horizontal?: AiFlyerLogoHorizontal
}

const LOGO_RE = /\blogo\b/
const TOP_RE = /\b(top|upper|header|heading|taas|itaas)\b/
const BOTTOM_RE = /\b(bottom|lower|baba|ibaba)\b|\b(above|near|by|beside|over)\s+(the\s+)?footer\b/
const LEFT_RE = /\b(left|kaliwa)\b/
const RIGHT_RE = /\b(right|kanan)\b/
const CENTER_RE = /\b(center|centre|centered|centred|middle|gitna)\b/
const PAGE_MIDDLE_RE =
  /\b(middle|center|centre|gitna)\s+(of|ng)\s+(the\s+)?(flyer|page|poster|image|design|canvas)\b|\bin\s+the\s+(exact\s+)?(middle|center|centre)\b|\bsa\s+gitna\b/

function readSentence(sentence: string): AiFlyerLogoPlacementRequest | null {
  const request: AiFlyerLogoPlacementRequest = {}
  const top = TOP_RE.test(sentence)
  const bottom = BOTTOM_RE.test(sentence)
  if (top && !bottom) request.vertical = 'top'
  else if (bottom && !top) request.vertical = 'bottom'
  else if (!top && !bottom && PAGE_MIDDLE_RE.test(sentence)) request.vertical = 'middle'

  const left = LEFT_RE.test(sentence)
  const right = RIGHT_RE.test(sentence)
  if (left && !right) request.horizontal = 'left'
  else if (right && !left) request.horizontal = 'right'
  else if (!left && !right && CENTER_RE.test(sentence)) request.horizontal = 'center'

  return request.vertical || request.horizontal ? request : null
}

/**
 * Logo placement asked for in the user's prompt, e.g. "logo on the right",
 * "put the logo in the middle", "logo at the bottom center". The last
 * sentence that mentions the logo with a position wins. Null when none.
 */
export function parseAiFlyerLogoPlacementFromPrompt(
  prompt: string
): AiFlyerLogoPlacementRequest | null {
  const sentences = prompt.toLowerCase().split(/[.!?;\n]+/)
  let found: AiFlyerLogoPlacementRequest | null = null
  for (const sentence of sentences) {
    if (!LOGO_RE.test(sentence)) continue
    found = readSentence(sentence) ?? found
  }
  return found
}

/**
 * Final logo position: the prompt request merged over `base` (the flyer's
 * current position on revise, or the default on create). A lone "middle" or
 * "bottom" centers the logo horizontally.
 */
export function resolveAiFlyerLogoPosition(
  prompt: string,
  base: AiFlyerLogoPosition | null | undefined
): AiFlyerLogoPosition {
  const start = splitAiFlyerLogoPosition(base ?? AI_FLYER_LOGO_POSITION_DEFAULT)
  const request = parseAiFlyerLogoPlacementFromPrompt(prompt)
  if (!request) return `${start.vertical}-${start.horizontal}`
  const vertical = request.vertical ?? start.vertical
  const horizontal =
    request.horizontal ??
    (request.vertical && request.vertical !== 'top' && request.vertical !== start.vertical
      ? 'center'
      : start.horizontal)
  return `${vertical}-${horizontal}`
}
