import fontkit from '@pdf-lib/fontkit'
import { FLYER_AE_BASELINE_RATIO } from '~~/shared/constants/flyerAePlacement'

export type FlyerAeFontMetrics = { ascent: number; descent: number; unitsPerEm: number }

/**
 * Baseline distance from the top of a CSS `line-height: 1` line, as a fraction of the font
 * size — where the browser draws the editor preview text, so the PDF stamp lands on it.
 */
export function flyerAeBaselineRatio(metrics: FlyerAeFontMetrics): number {
  const { ascent, unitsPerEm } = metrics
  const descent = Math.abs(metrics.descent)
  if (!(unitsPerEm > 0) || !(ascent > 0)) return FLYER_AE_BASELINE_RATIO
  const halfLeading = (unitsPerEm - (ascent + descent)) / 2
  return (ascent + halfLeading) / unitsPerEm
}

export function readFlyerAeFontMetrics(bytes: Uint8Array): FlyerAeFontMetrics {
  const font = fontkit.create(bytes)
  return { ascent: font.ascent, descent: font.descent, unitsPerEm: font.unitsPerEm }
}
