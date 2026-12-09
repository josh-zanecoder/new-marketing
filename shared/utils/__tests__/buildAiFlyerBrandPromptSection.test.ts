import { describe, expect, it } from 'vitest'
import { buildAiFlyerBrandPromptSection } from '../buildAiFlyerBrandPromptSection'
import { emptyAiFlyerBrandGuidelines } from '../parseAiFlyerBrandGuidelines'

describe('buildAiFlyerBrandPromptSection', () => {
  it('returns empty when no guidelines', () => {
    expect(buildAiFlyerBrandPromptSection(emptyAiFlyerBrandGuidelines())).toBe('')
  })

  it('includes brand name, logo, fonts, colors, compliance, and references', () => {
    const section = buildAiFlyerBrandPromptSection({
      brandName: 'Sistar Mortgage',
      fonts: ['Lexend'],
      colors: { primary: ['#BE1E2D'], secondary: ['#231F1F'] },
      colorNotes: 'Light yellow backgrounds',
      complianceWording: 'NMLS required text',
      referenceFlyerIds: ['flyer1'],
      logo: {
        dataUrl:
          'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
        fileName: 'sistar-logo.png',
        mime: 'image/png'
      }
    })
    expect(section).toContain('Sistar Mortgage')
    expect(section).toContain('Brand name / company title')
    expect(section).toContain('Brand logo')
    expect(section).toContain('sistar-logo.png')
    expect(section).toContain('Fonts only: Lexend')
    expect(section).toContain('#BE1E2D')
    expect(section).toContain('Light yellow backgrounds')
    expect(section).toContain('NMLS required text')
    expect(section).toContain('flyer1')
  })
})

