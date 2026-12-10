import { describe, expect, it, vi } from 'vitest'
import {
  resolveAiFlyerBrandLogoReference,
  resolveAiFlyerBrandLogoReferenceForGenerate
} from '../resolveAiFlyerBrandLogoReference'

vi.mock('../fetchAiFlyerBrandLogoFromUrl', () => ({
  fetchAiFlyerBrandLogoFromUrl: vi.fn(async ({ url, fileName }: { url: string; fileName?: string }) => ({
    dataUrl: 'data:image/png;base64,AAA',
    fileName: fileName || 'brand-logo.png',
    mime: 'image/png',
    base64: 'AAA',
    fromUrl: url
  }))
}))

describe('resolveAiFlyerBrandLogoReference', () => {
  it('maps a valid logo into a generate reference image', () => {
    const dataUrl =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    const ref = resolveAiFlyerBrandLogoReference({
      dataUrl,
      fileName: 'brand.png',
      mime: 'image/png'
    })
    expect(ref?.fileName).toBe('brand.png')
    expect(ref?.mime).toBe('image/png')
    expect(ref?.base64.length).toBeGreaterThan(0)
  })

  it('returns null when logo is missing', () => {
    expect(resolveAiFlyerBrandLogoReference(null)).toBeNull()
  })

  it('fetches https URL logos for generate', async () => {
    const ref = await resolveAiFlyerBrandLogoReferenceForGenerate({
      url: 'https://cdn.example.com/logo.png',
      fileName: 'logo.png',
      mime: 'image/png'
    })
    expect(ref?.fileName).toBe('logo.png')
    expect(ref?.mime).toBe('image/png')
    expect(ref?.base64).toBe('AAA')
  })
})
