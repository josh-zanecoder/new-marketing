import { describe, expect, it } from 'vitest'
import { buildAiFlyerRevisePrompt } from '../buildAiFlyerRevisePrompt'
import { emptyAiFlyerBrandGuidelines } from '../parseAiFlyerBrandGuidelines'

describe('buildAiFlyerRevisePrompt', () => {
  it('asks to revise the attached flyer with the user request', () => {
    const prompt = buildAiFlyerRevisePrompt({
      userPrompt: 'Make the headline bigger',
      flyerName: 'Spring promo',
      brandGuidelines: {
        ...emptyAiFlyerBrandGuidelines(),
        fonts: ['Lexend']
      }
    })
    expect(prompt).toContain('Revise the attached')
    expect(prompt).toContain('Spring promo')
    expect(prompt).toContain('Make the headline bigger')
    expect(prompt).toContain('Lexend')
  })
})
