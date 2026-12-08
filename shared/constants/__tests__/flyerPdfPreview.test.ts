import { describe, expect, it } from 'vitest'
import {
  FLYER_PDF_PREVIEW_JPEG_QUALITY,
  FLYER_PDF_PREVIEW_MAX_DEVICE_PIXEL_RATIO,
  FLYER_PDF_PREVIEW_MAX_SCALE,
  FLYER_PDF_PREVIEW_MAX_WIDTH
} from '../flyerPdfPreview'

describe('flyerPdfPreview', () => {
  it('targets a sharp full-view width with retina-aware caps', () => {
    expect(FLYER_PDF_PREVIEW_MAX_WIDTH).toBeGreaterThanOrEqual(1200)
    expect(FLYER_PDF_PREVIEW_JPEG_QUALITY).toBeGreaterThanOrEqual(0.9)
    expect(FLYER_PDF_PREVIEW_JPEG_QUALITY).toBeLessThanOrEqual(1)
    expect(FLYER_PDF_PREVIEW_MAX_SCALE).toBeGreaterThanOrEqual(2)
    expect(FLYER_PDF_PREVIEW_MAX_DEVICE_PIXEL_RATIO).toBeGreaterThanOrEqual(2)
  })
})
