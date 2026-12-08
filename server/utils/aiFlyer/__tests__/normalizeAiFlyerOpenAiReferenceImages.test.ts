import { describe, expect, it } from 'vitest'
import { normalizeAiFlyerOpenAiReferenceImages } from '../normalizeAiFlyerOpenAiReferenceImages'

describe('normalizeAiFlyerOpenAiReferenceImages', () => {
  it('keeps png/jpeg/webp and rasterizes svg', () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10" fill="red"/></svg>',
      'utf8'
    ).toString('base64')

    const out = normalizeAiFlyerOpenAiReferenceImages([
      {
        dataUrl: 'data:image/png;base64,AAA',
        fileName: 'a.png',
        mime: 'image/png',
        base64: 'AAA'
      },
      {
        dataUrl: `data:image/svg+xml;base64,${svg}`,
        fileName: 'logo.svg',
        mime: 'image/svg+xml',
        base64: svg
      },
      {
        dataUrl: 'data:image/gif;base64,BBB',
        fileName: 'skip.gif',
        mime: 'image/gif',
        base64: 'BBB'
      }
    ])

    expect(out).toHaveLength(2)
    expect(out[0]?.mime).toBe('image/png')
    expect(out[1]?.mime).toBe('image/png')
    expect(out[1]?.fileName).toBe('logo.png')
    expect(out[1]?.base64.length).toBeGreaterThan(20)
  })
})
