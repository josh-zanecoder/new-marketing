import { PDFDocument, degrees, rgb, type PDFFont } from 'pdf-lib'
import {
  FLYER_AE_ALIGN_CENTER,
  FLYER_AE_ALIGN_RIGHT,
  FLYER_AE_FONT_SIZE_MIN
} from '~~/shared/constants/flyerAePlacement'
import type { FlyerAePlacement, FlyerAeValues } from '~~/shared/types/flyerAePlacement'
import {
  mapVisualPointToPdfPoint,
  normalizePdfRotation,
  visualPageSize
} from '~~/shared/utils/flyerPdfPageCoordinates'
import { createFlyerAeFontEmbedder, type FlyerAeFontLoader } from './flyerAeFontEmbedder'

export class FlyerPdfStampError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'FlyerPdfStampError'
  }
}

const SHRINK_STEP = 0.5

async function loadPdf(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    return await PDFDocument.load(bytes)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[flyerAeStamp] could not load PDF', { error: message })
    throw new FlyerPdfStampError('This PDF cannot be edited (it may be encrypted or damaged).')
  }
}

/** Page count, or throws {@link FlyerPdfStampError} when the PDF cannot be stamped. */
export async function getFlyerPdfPageCount(bytes: Uint8Array): Promise<number> {
  const pdf = await loadPdf(bytes)
  return pdf.getPageCount()
}

/** Drop characters the standard PDF font cannot encode (avoids pdf-lib throwing). */
function toEncodableText(text: string, font: PDFFont): string {
  const supported = new Set(font.getCharacterSet())
  return Array.from(text.replace(/\s+/g, ' ').trim())
    .filter((char) => supported.has(char.codePointAt(0) ?? 0))
    .join('')
}

/** Largest size (down to the minimum) at which the text fits inside the box width. */
function fitFontSize(font: PDFFont, text: string, preferred: number, maxWidth: number): number {
  let size = preferred
  while (size > FLYER_AE_FONT_SIZE_MIN && font.widthOfTextAtSize(text, size) > maxWidth) {
    size -= SHRINK_STEP
  }
  return Math.max(size, FLYER_AE_FONT_SIZE_MIN)
}

function hexToRgb(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16)
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255)
}

/**
 * Overlay the AE values onto a copy of the flyer PDF. The stored original is never
 * modified; empty values and placements on missing pages are skipped.
 */
export async function stampFlyerAeOnPdf(
  bytes: Uint8Array,
  placements: ReadonlyArray<FlyerAePlacement>,
  values: FlyerAeValues,
  loadFont: FlyerAeFontLoader
): Promise<Uint8Array> {
  const pdf = await loadPdf(bytes)
  const pages = pdf.getPages()
  const fontFor = createFlyerAeFontEmbedder(pdf, loadFont)

  for (const placement of placements) {
    const page = pages[placement.page]
    if (!page) continue
    if (!(values[placement.field] ?? '').trim()) continue

    const { font, baselineRatio } = await fontFor(placement)
    const text = toEncodableText(values[placement.field] ?? '', font)
    if (!text) continue

    const cropBox = page.getCropBox()
    const box = { x: cropBox.x, y: cropBox.y, width: cropBox.width, height: cropBox.height }
    const rotation = normalizePdfRotation(page.getRotation().angle)
    const visual = visualPageSize(box, rotation)

    const boxWidth = placement.width * visual.width
    const size = fitFontSize(font, text, placement.fontSize, boxWidth)
    const textWidth = font.widthOfTextAtSize(text, size)

    let offset = 0
    if (placement.align === FLYER_AE_ALIGN_CENTER) offset = (boxWidth - textWidth) / 2
    else if (placement.align === FLYER_AE_ALIGN_RIGHT) offset = boxWidth - textWidth

    const baseline = mapVisualPointToPdfPoint(
      {
        x: placement.x * visual.width + offset,
        y: placement.y * visual.height + size * baselineRatio
      },
      box,
      rotation
    )

    page.drawText(text, {
      x: baseline.x,
      y: baseline.y,
      size,
      font,
      color: hexToRgb(placement.color),
      rotate: degrees(rotation)
    })
  }

  // No object streams: pdf-lib writes an incrementally updated Catalog (e.g. `5 1 obj`
  // from a C2PA / embedded-file update) into an object stream as generation 0 while the
  // trailer still points at generation 1, and pdf.js then renders the page blank.
  // Plain indirect objects keep the generation and stay readable everywhere.
  return pdf.save({ useObjectStreams: false })
}
