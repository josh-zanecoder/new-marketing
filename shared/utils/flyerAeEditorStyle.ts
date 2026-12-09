import type { FlyerAePlacement } from '../types/flyerAePlacement'
import { flyerAeFontCssFamily } from './flyerAeFontCss'

/** Font size in container-width units, so the editor text scales with the rendered page. */
export function flyerAeFontSizeCqw(fontSizePt: number, pageWidthPt: number): string {
  const width = pageWidthPt > 0 ? pageWidthPt : 1
  return `${((fontSizePt / width) * 100).toFixed(4)}cqw`
}

/** Absolute-position style (percent of the page) for one field box in the editor. */
export function flyerAeBoxStyle(
  placement: FlyerAePlacement,
  pageWidthPt: number
): Record<string, string> {
  return {
    left: `${placement.x * 100}%`,
    top: `${placement.y * 100}%`,
    width: `${placement.width * 100}%`,
    fontSize: flyerAeFontSizeCqw(placement.fontSize, pageWidthPt),
    fontFamily: flyerAeFontCssFamily(placement.font),
    // Faces without a bold file print regular; never let the browser fake a bold the PDF lacks.
    fontSynthesis: 'none',
    color: placement.color,
    textAlign: placement.align,
    fontWeight: placement.bold ? '700' : '400'
  }
}
