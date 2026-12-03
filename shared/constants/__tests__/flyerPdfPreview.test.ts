import { describe, expect, it } from 'vitest'
import {
  FLYER_PDF_PREVIEW_IMAGE_TYPE,
  FLYER_PDF_PREVIEW_MAX_SCALE,
  FLYER_PDF_PREVIEW_MAX_WIDTH
} from '../flyerPdfPreview'

describe('flyerPdfPreview', () => {
  it('exposes positive preview limits', () => {
    expect(FLYER_PDF_PREVIEW_MAX_WIDTH).toBeGreaterThan(0)
    expect(FLYER_PDF_PREVIEW_MAX_SCALE).toBeGreaterThan(0)
  })

  it('renders far wider than the ~1000 CSS px a page is shown at, losslessly', () => {
    expect(FLYER_PDF_PREVIEW_MAX_WIDTH).toBeGreaterThanOrEqual(3000)
    expect(FLYER_PDF_PREVIEW_IMAGE_TYPE).toBe('image/png')
  })
})
