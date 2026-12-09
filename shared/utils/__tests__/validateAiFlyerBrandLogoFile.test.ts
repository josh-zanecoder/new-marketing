import { describe, expect, it } from 'vitest'
import { AI_FLYER_BRAND_LOGO_MAX_BYTES } from '../../constants/aiFlyerBrandGuidelines'
import { validateAiFlyerBrandLogoFile } from '../validateAiFlyerBrandLogoFile'

describe('validateAiFlyerBrandLogoFile', () => {
  it('accepts image files under the size cap', () => {
    expect(
      validateAiFlyerBrandLogoFile({
        name: 'logo.png',
        type: 'image/png',
        size: 12_000
      })
    ).toEqual({ ok: true, mime: 'image/png' })
  })

  it('rejects pdf and oversized files', () => {
    expect(
      validateAiFlyerBrandLogoFile({
        name: 'logo.pdf',
        type: 'application/pdf',
        size: 1000
      }).ok
    ).toBe(false)
    expect(
      validateAiFlyerBrandLogoFile({
        name: 'logo.png',
        type: 'image/png',
        size: AI_FLYER_BRAND_LOGO_MAX_BYTES + 1
      }).ok
    ).toBe(false)
  })
})
