import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_BRAND_FONT_GROUPS,
  AI_FLYER_BRAND_FONT_SUGGESTIONS
} from '../aiFlyerBrandFontSuggestions'
import { AI_FLYER_BRAND_FONTS_MAX } from '../aiFlyerBrandGuidelines'
import { OFFICE_SYSTEM_FONTS } from '../officeSystemFonts'

describe('AI_FLYER_BRAND_FONT_GROUPS', () => {
  it('lists Office / system fonts first, then Google Fonts categories', () => {
    expect(AI_FLYER_BRAND_FONT_GROUPS[0]?.label).toBe('Microsoft Office & system')
    expect(AI_FLYER_BRAND_FONT_GROUPS.slice(1).map((group) => group.label)).toEqual([
      'Google Fonts · Sans serif',
      'Google Fonts · Serif',
      'Google Fonts · Display',
      'Google Fonts · Handwriting',
      'Google Fonts · Monospace'
    ])
  })

  it('covers Word fonts and the full Google Fonts catalog', () => {
    for (const name of ['Calibri', 'Times New Roman', 'Century Gothic', 'Aptos']) {
      expect(OFFICE_SYSTEM_FONTS).toContain(name)
    }
    for (const name of ['Lexend', 'Poppins', 'Montserrat', 'Playfair Display', 'Pacifico']) {
      expect(AI_FLYER_BRAND_FONT_SUGGESTIONS).toContain(name)
    }
    expect(AI_FLYER_BRAND_FONT_SUGGESTIONS.length).toBeGreaterThan(1500)
  })

  it('has no duplicate suggestions', () => {
    expect(new Set(AI_FLYER_BRAND_FONT_SUGGESTIONS).size).toBe(AI_FLYER_BRAND_FONT_SUGGESTIONS.length)
  })

  it('allows many brand fonts', () => {
    expect(AI_FLYER_BRAND_FONTS_MAX).toBe(30)
  })
})
