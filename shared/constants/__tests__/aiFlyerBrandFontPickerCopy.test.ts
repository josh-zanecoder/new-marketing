import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_BRAND_FONT_PICKER_EMPTY,
  AI_FLYER_BRAND_FONT_PICKER_RESULT_LIMIT
} from '../aiFlyerBrandFontPickerCopy'

describe('aiFlyerBrandFontPickerCopy', () => {
  it('caps rendered results and explains free typing', () => {
    expect(AI_FLYER_BRAND_FONT_PICKER_RESULT_LIMIT).toBe(150)
    expect(AI_FLYER_BRAND_FONT_PICKER_EMPTY).toContain('press Enter')
  })
})
