import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_BRAND_ADD_FONT_LABEL,
  AI_FLYER_BRAND_ADD_PRIMARY_COLOR_LABEL,
  AI_FLYER_BRAND_ADD_SECONDARY_COLOR_LABEL,
  AI_FLYER_BRAND_FONTS_MAX,
  AI_FLYER_BRAND_FOOTER_LABEL,
  AI_FLYER_BRAND_FOOTER_MAX_BYTES,
  AI_FLYER_BRAND_FOOTER_UPLOAD_LABEL,
  AI_FLYER_BRAND_LOGO_LABEL,
  AI_FLYER_BRAND_LOGO_MAX_BYTES,
  AI_FLYER_BRAND_LOGO_URL_APPLY_LABEL,
  AI_FLYER_BRAND_NAME_LABEL,
  AI_FLYER_BRAND_NAME_MAX_LENGTH
} from '../aiFlyerBrandGuidelines'

describe('aiFlyerBrandGuidelines', () => {
  it('exposes brand name, add-more labels, font max, logo, and footer limits', () => {
    expect(AI_FLYER_BRAND_NAME_LABEL).toBe('Brand name')
    expect(AI_FLYER_BRAND_NAME_MAX_LENGTH).toBe(120)
    expect(AI_FLYER_BRAND_ADD_FONT_LABEL).toBe('Add more fonts')
    expect(AI_FLYER_BRAND_ADD_PRIMARY_COLOR_LABEL).toContain('primary')
    expect(AI_FLYER_BRAND_ADD_SECONDARY_COLOR_LABEL).toContain('secondary')
    expect(AI_FLYER_BRAND_FONTS_MAX).toBe(30)
    expect(AI_FLYER_BRAND_LOGO_LABEL).toBe('Brand logo')
    expect(AI_FLYER_BRAND_LOGO_MAX_BYTES).toBe(2 * 1024 * 1024)
    expect(AI_FLYER_BRAND_LOGO_URL_APPLY_LABEL).toBe('Use link')
    expect(AI_FLYER_BRAND_FOOTER_LABEL).toBe('Compliance footer')
    expect(AI_FLYER_BRAND_FOOTER_UPLOAD_LABEL).toBe('Upload footer')
    expect(AI_FLYER_BRAND_FOOTER_MAX_BYTES).toBe(AI_FLYER_BRAND_LOGO_MAX_BYTES)
  })
})

