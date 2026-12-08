import { describe, expect, it } from 'vitest'
import { resolveFlyerPdfPreviewScale } from '../resolveFlyerPdfPreviewScale'

describe('resolveFlyerPdfPreviewScale', () => {
  it('scales up for retina within max scale', () => {
    expect(
      resolveFlyerPdfPreviewScale({
        pageWidth: 612,
        maxWidth: 1400,
        devicePixelRatio: 2,
        maxDevicePixelRatio: 2,
        maxScale: 3
      })
    ).toBeCloseTo(3, 5)
  })

  it('falls back to 1 for invalid page width', () => {
    expect(
      resolveFlyerPdfPreviewScale({
        pageWidth: 0,
        maxWidth: 1400,
        devicePixelRatio: 2,
        maxDevicePixelRatio: 2,
        maxScale: 3
      })
    ).toBe(1)
  })
})
