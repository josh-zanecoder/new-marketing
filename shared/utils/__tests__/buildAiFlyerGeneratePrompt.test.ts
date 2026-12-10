import { describe, expect, it } from 'vitest'
import { buildAiFlyerGeneratePrompt } from '../buildAiFlyerGeneratePrompt'
import { emptyAiFlyerBrandGuidelines } from '../parseAiFlyerBrandGuidelines'

describe('buildAiFlyerGeneratePrompt', () => {
  it('includes name, brand, references, and user prompt', () => {
    const text = buildAiFlyerGeneratePrompt({
      flyerName: 'Spring promo',
      userPrompt: 'Wholesale rate sheet',
      brandGuidelines: {
        ...emptyAiFlyerBrandGuidelines(),
        fonts: ['Lexend'],
        complianceWording: 'Equal Housing'
      },
      referenceFileNames: ['sample.png']
    })
    expect(text).toContain('Spring promo')
    expect(text).toContain('1080x1350')
    expect(text).toContain('Lexend')
    expect(text).toContain('Equal Housing')
    expect(text).toContain('sample.png')
    expect(text).toContain('Wholesale rate sheet')
  })
})
