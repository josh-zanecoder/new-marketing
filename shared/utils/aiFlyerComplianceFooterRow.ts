import {
  AI_FLYER_FOOTER_FONT_ADVANCE_REGULAR,
  AI_FLYER_FOOTER_FONT_ASCENT,
  AI_FLYER_FOOTER_FONT_DESCENT,
  AI_FLYER_FOOTER_FONT_FALLBACK_ADVANCE,
  AI_FLYER_FOOTER_FONT_UNITS_PER_EM
} from '../constants/aiFlyerFooterFontMetrics'
import { aiFlyerContrastRatio, type AiFlyerRgb } from './aiFlyerStampBlend'

export type AiFlyerFooterRowSize = { width: number; height: number }
export type AiFlyerFooterRowRect = { x: number; y: number; width: number; height: number }

/** Footer row parts: image (left), label (middle), NMLS lines (right). */
export type AiFlyerFooterRowInput = {
  /** Flyer width in px; font size, gaps and image size scale with it. */
  canvasWidth: number
  /** Width available for the row (flyer width minus side padding). */
  width: number
  image: AiFlyerFooterRowSize | null
  label: string
  nmls: string
}

export type AiFlyerFooterRowLayout = {
  width: number
  height: number
  fontSize: number
  lineHeight: number
  image: AiFlyerFooterRowRect | null
  /** `justify[i]`: stretch line i to the full label width (all but each paragraph's last line). */
  label: { x: number; y: number; width: number; lines: string[]; justify: boolean[] }
  nmls: { right: number; y: number; lines: string[] }
}

export const AI_FLYER_FOOTER_ROW_MAX_FONT_RATIO = 0.0135
export const AI_FLYER_FOOTER_ROW_MIN_FONT_RATIO = 0.0095
export const AI_FLYER_FOOTER_ROW_GAP_RATIO = 0.022
export const AI_FLYER_FOOTER_ROW_LINE_HEIGHT = 1.25
/** Image is at least this many font sizes tall so the Equal Housing mark stays legible. */
export const AI_FLYER_FOOTER_ROW_IMAGE_MIN_HEIGHT_EM = 3.4
export const AI_FLYER_FOOTER_ROW_IMAGE_MAX_WIDTH_RATIO = 0.16
/** Label may wrap to this many lines (or as many as the NMLS block) before the font shrinks. */
export const AI_FLYER_FOOTER_ROW_LABEL_MIN_LINES = 3
export const AI_FLYER_FOOTER_ROW_NMLS_MAX_LINES = 6

const FONT_STEP_PX = 0.25

export const AI_FLYER_FOOTER_TEXT_DARK = '#231F1F'
export const AI_FLYER_FOOTER_TEXT_LIGHT = '#FFFFFF'
const TEXT_DARK_RGB: AiFlyerRgb = [0x23, 0x1f, 0x1f]
const TEXT_LIGHT_RGB: AiFlyerRgb = [0xff, 0xff, 0xff]

/** Dark text on light bands, white text on dark bands. */
export function aiFlyerFooterTextColor(band: AiFlyerRgb): string {
  return aiFlyerContrastRatio(TEXT_DARK_RGB, band) >= aiFlyerContrastRatio(TEXT_LIGHT_RGB, band)
    ? AI_FLYER_FOOTER_TEXT_DARK
    : AI_FLYER_FOOTER_TEXT_LIGHT
}

export function measureAiFlyerFooterText(text: string, fontSize: number): number {
  let units = 0
  for (const char of text) {
    units +=
      AI_FLYER_FOOTER_FONT_ADVANCE_REGULAR[char.codePointAt(0)!] ??
      AI_FLYER_FOOTER_FONT_FALLBACK_ADVANCE
  }
  return (units / AI_FLYER_FOOTER_FONT_UNITS_PER_EM) * fontSize
}

/** NMLS / license lines as typed (one per line, blanks dropped, capped). */
export function splitAiFlyerFooterNmlsLines(nmls: string): string[] {
  return nmls
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .slice(0, AI_FLYER_FOOTER_ROW_NMLS_MAX_LINES)
}

function breakLongWord(word: string, maxWidth: number, fontSize: number): string[] {
  const parts: string[] = []
  let current = ''
  for (const char of word) {
    if (current && measureAiFlyerFooterText(current + char, fontSize) > maxWidth) {
      parts.push(current)
      current = char
    } else {
      current += char
    }
  }
  if (current) parts.push(current)
  return parts
}

/** Greedy word wrap; newlines in the label start a new line. */
export function wrapAiFlyerFooterText(text: string, maxWidth: number, fontSize: number): string[] {
  return wrapAiFlyerFooterParagraphs(text, maxWidth, fontSize).lines
}

/** Word wrap plus, per line, whether it ends a paragraph (paragraph ends are not justified). */
function wrapAiFlyerFooterParagraphs(text: string, maxWidth: number, fontSize: number) {
  const lines: string[] = []
  const paragraphEnd: boolean[] = []
  for (const paragraph of text.split(/\r?\n/)) {
    const words = paragraph.split(/\s+/).filter(Boolean)
    let current = ''
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word
      if (measureAiFlyerFooterText(candidate, fontSize) <= maxWidth) {
        current = candidate
        continue
      }
      if (current) lines.push(current)
      if (measureAiFlyerFooterText(word, fontSize) <= maxWidth) {
        current = word
      } else {
        const pieces = breakLongWord(word, maxWidth, fontSize)
        lines.push(...pieces.slice(0, -1))
        current = pieces.at(-1) ?? ''
      }
    }
    if (current) lines.push(current)
    while (paragraphEnd.length < lines.length) paragraphEnd.push(false)
    if (lines.length) paragraphEnd[lines.length - 1] = true
  }
  return { lines, paragraphEnd }
}

function layoutAtFontSize(input: AiFlyerFooterRowInput, fontSize: number): AiFlyerFooterRowLayout {
  const { width, image } = input
  const lineHeight = fontSize * AI_FLYER_FOOTER_ROW_LINE_HEIGHT
  const gap = input.canvasWidth * AI_FLYER_FOOTER_ROW_GAP_RATIO
  const label = input.label.trim()
  const nmlsLines = splitAiFlyerFooterNmlsLines(input.nmls)
  const nmlsWidth = Math.max(0, ...nmlsLines.map((line) => measureAiFlyerFooterText(line, fontSize)))

  let rows = Math.max(1, nmlsLines.length)
  let imageSize: AiFlyerFooterRowSize | null = null
  let labelWidth = 0
  let labelLines: string[] = []
  let paragraphEnd: boolean[] = []
  for (let pass = 0; pass < 4; pass += 1) {
    const rowHeight = Math.max(rows * lineHeight, fontSize * AI_FLYER_FOOTER_ROW_IMAGE_MIN_HEIGHT_EM)
    if (image) {
      const aspect = image.width / image.height
      const imageWidth = Math.min(rowHeight * aspect, width * AI_FLYER_FOOTER_ROW_IMAGE_MAX_WIDTH_RATIO)
      imageSize = { width: imageWidth, height: imageWidth / aspect }
    }
    const gaps = (imageSize && label ? gap : 0) + (nmlsLines.length && (label || imageSize) ? gap : 0)
    labelWidth = Math.max(0, width - (imageSize?.width ?? 0) - nmlsWidth - gaps)
    const wrapped = label
      ? wrapAiFlyerFooterParagraphs(label, labelWidth, fontSize)
      : { lines: [], paragraphEnd: [] }
    labelLines = wrapped.lines
    paragraphEnd = wrapped.paragraphEnd
    const nextRows = Math.max(1, nmlsLines.length, labelLines.length)
    if (nextRows === rows) break
    rows = nextRows
  }

  const textHeight = Math.max(labelLines.length, nmlsLines.length) * lineHeight
  const height = Math.ceil(Math.max(textHeight, imageSize?.height ?? 0, lineHeight))
  const imageRect = imageSize
    ? {
        x: 0,
        y: (height - imageSize.height) / 2,
        width: imageSize.width,
        height: imageSize.height
      }
    : null
  const labelX = imageRect ? imageRect.width + gap : 0
  return {
    width,
    height,
    fontSize,
    lineHeight,
    image: imageRect,
    label: {
      x: labelX,
      y: (height - labelLines.length * lineHeight) / 2,
      width: labelWidth,
      lines: labelLines,
      justify: labelLines.map((line, i) => !paragraphEnd[i] && line.includes(' '))
    },
    nmls: {
      right: width,
      y: (height - nmlsLines.length * lineHeight) / 2,
      lines: nmlsLines
    }
  }
}

/**
 * One straight row: image left, label middle (wrapped), NMLS lines right-aligned.
 * Uses the largest font that keeps the label within a few lines, never below the readable minimum.
 */
export function layoutAiFlyerComplianceFooterRow(input: AiFlyerFooterRowInput): AiFlyerFooterRowLayout {
  const maxFont = input.canvasWidth * AI_FLYER_FOOTER_ROW_MAX_FONT_RATIO
  const minFont = input.canvasWidth * AI_FLYER_FOOTER_ROW_MIN_FONT_RATIO
  for (let fontSize = maxFont; fontSize > minFont; fontSize -= FONT_STEP_PX) {
    const layout = layoutAtFontSize(input, fontSize)
    const maxLabelLines = Math.max(AI_FLYER_FOOTER_ROW_LABEL_MIN_LINES, layout.nmls.lines.length)
    if (layout.label.lines.length <= maxLabelLines) return layout
  }
  return layoutAtFontSize(input, minFont)
}

export function hasAiFlyerComplianceFooterContent(footer: {
  image: unknown
  label: string
  nmls: string
}): boolean {
  return Boolean(footer.image) || Boolean(footer.label.trim()) || splitAiFlyerFooterNmlsLines(footer.nmls).length > 0
}

function escapeSvgText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const round = (n: number) => Math.round(n * 100) / 100

/** Baseline of line `index` inside a block starting at `top`. */
function baseline(top: number, index: number, layout: AiFlyerFooterRowLayout): number {
  const em = layout.fontSize / AI_FLYER_FOOTER_FONT_UNITS_PER_EM
  const glyphHeight = (AI_FLYER_FOOTER_FONT_ASCENT + AI_FLYER_FOOTER_FONT_DESCENT) * em
  return top + index * layout.lineHeight + (layout.lineHeight - glyphHeight) / 2 + AI_FLYER_FOOTER_FONT_ASCENT * em
}

/** Words placed at measured x positions so the line fills the label width. */
function justifiedWordSpans(line: string, layout: AiFlyerFooterRowLayout): string {
  const words = line.split(' ')
  const { fontSize } = layout
  const extra = (layout.label.width - measureAiFlyerFooterText(line, fontSize)) / (words.length - 1)
  const space = measureAiFlyerFooterText(' ', fontSize)
  let x = layout.label.x
  return words
    .map((word) => {
      const span = `<tspan x="${round(x)}">${escapeSvgText(word)}</tspan>`
      x += measureAiFlyerFooterText(word, fontSize) + space + extra
      return span
    })
    .join('')
}

/**
 * SVG for the row at (0,0) in row units. Wrap it in a nested `<svg viewBox>` to place/scale it.
 * `imageCard` paints a small card behind the image (when it would vanish on the band).
 */
export function aiFlyerComplianceFooterRowSvg(
  layout: AiFlyerFooterRowLayout,
  options: {
    textColor: string
    fontFamily: string
    imageHref: string | null
    imageCard?: string | null
  }
): string {
  const parts: string[] = []
  const img = layout.image
  if (img && options.imageHref) {
    if (options.imageCard) {
      const pad = layout.fontSize * 0.3
      parts.push(
        `<rect x="${round(img.x - pad)}" y="${round(img.y - pad)}" width="${round(img.width + pad * 2)}" height="${round(img.height + pad * 2)}" rx="${round(pad)}" fill="${options.imageCard}"/>`
      )
    }
    parts.push(
      `<image x="${round(img.x)}" y="${round(img.y)}" width="${round(img.width)}" height="${round(img.height)}" preserveAspectRatio="xMidYMid meet" href="${escapeSvgText(options.imageHref)}"/>`
    )
  }
  const textAttrs = `font-family="${escapeSvgText(options.fontFamily)}" font-size="${round(layout.fontSize)}" fill="${options.textColor}"`
  layout.label.lines.forEach((line, index) => {
    const y = round(baseline(layout.label.y, index, layout))
    if (!layout.label.justify[index]) {
      parts.push(`<text x="${round(layout.label.x)}" y="${y}" ${textAttrs}>${escapeSvgText(line)}</text>`)
      return
    }
    parts.push(`<text y="${y}" ${textAttrs}>${justifiedWordSpans(line, layout)}</text>`)
  })
  layout.nmls.lines.forEach((line, index) => {
    parts.push(
      `<text x="${round(layout.nmls.right)}" y="${round(baseline(layout.nmls.y, index, layout))}" text-anchor="end" ${textAttrs}>${escapeSvgText(line)}</text>`
    )
  })
  return parts.join('')
}
