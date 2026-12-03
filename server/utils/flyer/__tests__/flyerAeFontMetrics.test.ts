import { describe, expect, it } from 'vitest'
import { flyerAeBaselineRatio, readFlyerAeFontMetrics } from '../flyerAeFontMetrics'
import { loadTestFlyerAeFont } from './flyerAeTestFontLoader'
import { FLYER_AE_BASELINE_RATIO } from '~~/shared/constants/flyerAePlacement'

describe('flyerAeBaselineRatio', () => {
  it('matches where CSS line-height: 1 puts the baseline', () => {
    // ascent 900 + descent 300 = 1200 > 1000 → half-leading −100 → baseline 800/1000
    expect(flyerAeBaselineRatio({ ascent: 900, descent: -300, unitsPerEm: 1000 })).toBeCloseTo(0.8)
  })

  it('falls back to the default ratio for broken metrics', () => {
    expect(flyerAeBaselineRatio({ ascent: 0, descent: 0, unitsPerEm: 0 })).toBe(FLYER_AE_BASELINE_RATIO)
  })

  it('reads real metrics from a bundled font (Arimo ≈ Arial)', async () => {
    const metrics = readFlyerAeFontMetrics(await loadTestFlyerAeFont('arimo-400.woff'))
    expect(metrics.unitsPerEm).toBe(2048)
    expect(flyerAeBaselineRatio(metrics)).toBeCloseTo(0.8467, 3)
  })
})
