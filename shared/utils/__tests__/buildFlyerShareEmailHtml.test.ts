import { describe, expect, it } from 'vitest'
import { buildFlyerShareEmailHtml } from '../buildFlyerShareEmailHtml'

describe('buildFlyerShareEmailHtml', () => {
  it('embeds image flyers', () => {
    const html = buildFlyerShareEmailHtml({
      flyerName: 'Spring rates',
      imageUrl: 'https://cdn.example.com/flyer.png'
    })
    expect(html).toContain('alt="Spring rates"')
    expect(html).toContain('https://cdn.example.com/flyer.png')
    expect(html).toContain('<img')
    expect(html).not.toContain('<p')
  })

  it('links PDF flyers', () => {
    const html = buildFlyerShareEmailHtml({
      flyerName: 'Guide',
      imageUrl: 'https://cdn.example.com/guide.pdf',
      isPdf: true
    })
    expect(html).toContain('Open PDF flyer')
    expect(html).toContain('https://cdn.example.com/guide.pdf')
    expect(html).not.toContain('Guide')
  })
})
