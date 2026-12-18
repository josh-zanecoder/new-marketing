import { describe, expect, it } from 'vitest'
import {
  buildAiFlyerBrandPromptSection,
  buildAiFlyerReservedZonesPromptLines
} from '../buildAiFlyerBrandPromptSection'
import { emptyAiFlyerBrandGuidelines } from '../parseAiFlyerBrandGuidelines'

describe('buildAiFlyerBrandPromptSection', () => {
  it('returns empty when no guidelines', () => {
    expect(buildAiFlyerBrandPromptSection(emptyAiFlyerBrandGuidelines())).toBe('')
  })

  it('flag off: original brand wording, no footer mention', () => {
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
      },
      footer: {
        image: {
          dataUrl:
            'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          fileName: 'equal-housing.png',
          mime: 'image/png'
        },
        label: 'Equal Housing Lender',
        nmls: 'Corporate NMLS#: 68434'
      }
    })
    expect(section).toContain('Sistar Mortgage')
    expect(section).toContain('Brand name / company title')
    expect(section).toContain(
      '- Brand logo: use the attached brand logo image (sistar-logo.png); place it clearly on the flyer; do not invent a different logo.'
    )
    expect(section).toContain('- Mandatory compliance wording (include on the flyer):')
    expect(section).not.toMatch(/footer/i)
    expect(section).toContain('Fonts only: Lexend')
    // Colors live in the dedicated palette block (buildAiFlyerColorPalettePrompt).
    expect(section).not.toContain('#BE1E2D')
    expect(section).toContain('NMLS required text')
    expect(section).toContain('flyer1')
  })

  it('drops logo/footer/compliance copy for the AI when those assets are stamped', () => {
    const section = buildAiFlyerBrandPromptSection(
      {
        ...emptyAiFlyerBrandGuidelines(),
        brandName: 'Sistar Mortgage',
        complianceWording: 'Corporate NMLS#: 68434',
        logo: { dataUrl: 'data:image/png;base64,AAAA', fileName: 'logo.png', mime: 'image/png' },
        footer: {
          image: { dataUrl: 'data:image/png;base64,AAAA', fileName: 'eho.png', mime: 'image/png' },
          label: 'Equal Housing Lender',
          nmls: 'Corporate NMLS#: 68434'
        }
      },
      {
        logoArea: { label: 'top-left corner', leftPct: 1, rightPct: 47, topPct: 1, bottomPct: 18 },
        footerHeightPct: 9
      }
    )
    expect(section).toContain('Sistar Mortgage')
    expect(section).toContain('do not render it as a logo')
    expect(section).not.toContain('Brand logo: use the attached')
    expect(section).not.toContain('Mandatory compliance wording')
    expect(section).not.toContain('NMLS#: 68434')
  })

  it('tells the AI to keep the headline out of the logo area', () => {
    const section = buildAiFlyerReservedZonesPromptLines({
      logoArea: { label: 'top-left corner', leftPct: 0, rightPct: 49, topPct: 0, bottomPct: 20 },
      footerHeightPct: 9
    }).join('\n')
    expect(section).toContain('Nothing may enter, touch, or sit behind this rectangle')
    expect(section).toContain('Start the headline and every other element in this column below 20% of the height.')
  })
})

