import { describe, expect, it } from 'vitest'
import {
  aiFlyerBrandLogoPreviewSrc,
  parseAiFlyerBrandLogo
} from '../parseAiFlyerBrandLogo'

describe('parseAiFlyerBrandLogo', () => {
  it('accepts a small PNG data URL logo', () => {
    const dataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const parsed = parseAiFlyerBrandLogo({
      dataUrl,
      fileName: 'sistar-logo.png',
      mime: 'image/png'
    })
    expect(parsed?.fileName).toBe('sistar-logo.png')
    expect(parsed?.mime).toBe('image/png')
    expect(parsed?.dataUrl?.startsWith('data:image/png;base64,')).toBe(true)
  })

  it('accepts a public https logo URL', () => {
    const parsed = parseAiFlyerBrandLogo({
      url: 'https://cdn.example.com/assets/sistar-logo.png'
    })
    expect(parsed?.url).toBe('https://cdn.example.com/assets/sistar-logo.png')
    expect(parsed?.fileName).toBe('sistar-logo.png')
    expect(parsed?.mime).toBe('image/png')
    expect(parsed?.dataUrl).toBeUndefined()
  })

  it('rejects non-image or empty payloads', () => {
    expect(parseAiFlyerBrandLogo(null)).toBeNull()
    expect(
      parseAiFlyerBrandLogo({
        dataUrl: 'data:application/pdf;base64,AAAA',
        fileName: 'x.pdf'
      })
    ).toBeNull()
    expect(parseAiFlyerBrandLogo({ url: 'http://insecure.example/logo.png' })).toBeNull()
  })

  it('prefers preview from dataUrl then url', () => {
    expect(
      aiFlyerBrandLogoPreviewSrc({
        dataUrl: 'data:image/png;base64,AAA',
        fileName: 'a.png',
        mime: 'image/png',
        url: 'https://cdn.example.com/b.png'
      })
    ).toBe('data:image/png;base64,AAA')
    expect(
      aiFlyerBrandLogoPreviewSrc({
        fileName: 'b.png',
        mime: 'image/png',
        url: 'https://cdn.example.com/b.png'
      })
    ).toBe('https://cdn.example.com/b.png')
  })
})
