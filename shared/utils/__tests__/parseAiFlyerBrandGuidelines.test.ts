import { describe, expect, it } from 'vitest'
import {
  emptyAiFlyerBrandGuidelines,
  isAiFlyerBrandGuidelinesConfigured,
  parseAiFlyerBrandGuidelines,
  splitAiFlyerBrandListInput
} from '../parseAiFlyerBrandGuidelines'

describe('parseAiFlyerBrandGuidelines', () => {
  it('returns empty structure for missing input (no default brand)', () => {
    expect(parseAiFlyerBrandGuidelines(undefined)).toEqual(emptyAiFlyerBrandGuidelines())
    expect(parseAiFlyerBrandGuidelines(null)).toEqual(emptyAiFlyerBrandGuidelines())
    expect(isAiFlyerBrandGuidelinesConfigured(emptyAiFlyerBrandGuidelines())).toBe(false)
  })

  it('normalizes fonts, hex colors, and text fields', () => {
    const parsed = parseAiFlyerBrandGuidelines({
      brandName: '  Sistar Mortgage  ',
      fonts: [' Lexend ', 'Poppins', 'lexend', ''],
      colors: {
        primary: ['#be1e2d', 'not-a-color', '#FBB040'],
        secondary: ['#231F1F', '#fff6e9']
      },
      colorNotes: '  Light yellows for backgrounds  ',
      complianceWording: ' Equal Housing Lender ',
      referenceFlyerIds: ['abc', 'abc', ' def ']
    })
    expect(parsed.brandName).toBe('Sistar Mortgage')
    expect(parsed.fonts).toEqual(['Lexend', 'Poppins'])
    expect(parsed.colors.primary).toEqual(['#BE1E2D', '#FBB040'])
    expect(parsed.colors.secondary).toEqual(['#231F1F', '#FFF6E9'])
    expect(parsed.colorNotes).toBe('Light yellows for backgrounds')
    expect(parsed.complianceWording).toBe('Equal Housing Lender')
    expect(parsed.referenceFlyerIds).toEqual(['abc', 'def'])
    expect(parsed.logo).toBeNull()
    expect(parsed.footer).toBeNull()
    expect(isAiFlyerBrandGuidelinesConfigured(parsed)).toBe(true)
  })

  it('accepts companyName or title aliases for brand name', () => {
    expect(parseAiFlyerBrandGuidelines({ companyName: 'Acme Lending' }).brandName).toBe(
      'Acme Lending'
    )
    expect(parseAiFlyerBrandGuidelines({ title: 'Acme Title' }).brandName).toBe('Acme Title')
    expect(
      isAiFlyerBrandGuidelinesConfigured(
        parseAiFlyerBrandGuidelines({ brandName: 'Only Name' })
      )
    ).toBe(true)
  })

  it('treats a brand logo or footer alone as configured', () => {
    const dataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const parsed = parseAiFlyerBrandGuidelines({
      logo: { dataUrl, fileName: 'logo.png', mime: 'image/png' }
    })
    expect(parsed.logo?.fileName).toBe('logo.png')
    expect(parsed.footer).toBeNull()
    expect(isAiFlyerBrandGuidelinesConfigured(parsed)).toBe(true)

    const fromUrl = parseAiFlyerBrandGuidelines({
      logo: { url: 'https://cdn.example.com/logo.png' }
    })
    expect(fromUrl.logo?.url).toContain('cdn.example.com')
    expect(isAiFlyerBrandGuidelinesConfigured(fromUrl)).toBe(true)

    const footerOnly = parseAiFlyerBrandGuidelines({
      footer: { dataUrl, fileName: 'footer.png', mime: 'image/png' }
    })
    expect(footerOnly.footer?.fileName).toBe('footer.png')
    expect(isAiFlyerBrandGuidelinesConfigured(footerOnly)).toBe(true)
  })

  it('splits admin list input by newline or comma', () => {
    expect(splitAiFlyerBrandListInput('Lexend\nPoppins, Century Gothic')).toEqual([
      'Lexend',
      'Poppins',
      'Century Gothic'
    ])
  })
})
