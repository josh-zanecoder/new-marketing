import fontkit from '@pdf-lib/fontkit'
import type { PDFDocument, PDFFont } from 'pdf-lib'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import { flyerAeFontFileFor } from '~~/shared/utils/flyerAeFontFace'
import { flyerAeBaselineRatio, readFlyerAeFontMetrics } from './flyerAeFontMetrics'

/** Reads a bundled font file by name (Nitro server assets in prod, disk in tests). */
export type FlyerAeFontLoader = (file: string) => Promise<Uint8Array>

export type FlyerAeEmbeddedFont = { font: PDFFont; baselineRatio: number }

/**
 * Embeds each bundled face once per document (subset, so only the used glyphs ship)
 * and returns it with its CSS-matching baseline ratio.
 */
export function createFlyerAeFontEmbedder(pdf: PDFDocument, loadFont: FlyerAeFontLoader) {
  pdf.registerFontkit(fontkit)
  const cache = new Map<string, Promise<FlyerAeEmbeddedFont>>()

  async function embed(file: string): Promise<FlyerAeEmbeddedFont> {
    const bytes = await loadFont(file)
    const font = await pdf.embedFont(bytes, { subset: true })
    return { font, baselineRatio: flyerAeBaselineRatio(readFlyerAeFontMetrics(bytes)) }
  }

  return function fontFor(placement: Pick<FlyerAePlacement, 'font' | 'bold'>) {
    const file = flyerAeFontFileFor(placement.font, placement.bold)
    let pending = cache.get(file)
    if (!pending) {
      pending = embed(file)
      cache.set(file, pending)
    }
    return pending
  }
}
