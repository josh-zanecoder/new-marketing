import { describe, expect, it } from 'vitest'
import { FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX } from '../../constants/flyerShareEmailLayout'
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

  it('caps the image at the email column width so it is not upscaled (blurry)', () => {
    const html = buildFlyerShareEmailHtml({
      flyerName: 'Spring rates',
      imageUrl: 'https://cdn.example.com/flyer.png'
    })
    expect(html).toContain(`width="${FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX}"`)
    expect(html).toContain(`max-width: ${FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX}px`)
    expect(html).toContain('margin: 0 auto')
  })

  it('tells recipients to view the attached PDF flyer', () => {
    const html = buildFlyerShareEmailHtml({
      flyerName: 'Guide',
      imageUrl: 'https://cdn.example.com/guide.pdf',
      isPdf: true
    })
    expect(html).toContain('Guide is attached as a PDF.')
    expect(html).not.toContain('Open PDF flyer')
    expect(html).not.toContain('https://cdn.example.com/guide.pdf')
  })
})
