import { afterEach, describe, expect, it } from 'vitest'
import {
  CTA_CLICK_PARAM,
  applyCampaignCtaLinks,
  buildCtaClickReport,
  rewriteCtaLinksForRedirect
} from '~~/shared/campaignCtaLinks'
import { ctaClickUrlBuilder, verifyCtaClickToken } from '../ctaClickToken'

const html = `
  <a href="https://example.com/?ref=logo">Summit</a>
  <a href="https://example.com/apply?ref=hero-button">Apply now</a>
  <a href="https://example.com/calculator?ref=rate-card">Calculate my payment</a>
  <a href="https://example.com/book-a-call?ref=officer-card">Book a free call</a>
  <a href="{{unsubscribe}}">Unsubscribe</a>`

function hrefOf(sent: string, label: string): string {
  const match = new RegExp(`<a href="([^"]+)"[^>]*>${label}</a>`).exec(sent)
  return (match?.[1] ?? '').replace(/&amp;/g, '&')
}

/** What the click endpoint stores for a verified token. */
function recordClick(trackedHref: string, links: { id: string; href: string }[], secret: string) {
  const token = new URL(trackedHref).searchParams.get('token') ?? ''
  const payload = verifyCtaClickToken(token, secret)
  if (!payload) throw new Error('token rejected')
  const link = links.find((row) => row.id === payload.l)!
  const clicked = new URL(link.href)
  clicked.searchParams.set(CTA_CLICK_PARAM, link.id)
  return { email: payload.e, link: clicked.toString(), at: new Date().toISOString(), destination: link.href }
}

describe('CTA click flow: send, click, report', () => {
  const prevBase = process.env.MARKETING_PUBLIC_BASE_URL
  afterEach(() => {
    if (prevBase === undefined) delete process.env.MARKETING_PUBLIC_BASE_URL
    else process.env.MARKETING_PUBLIC_BASE_URL = prevBase
  })

  it('counts each click on the button the recipient pressed', () => {
    process.env.MARKETING_PUBLIC_BASE_URL = 'http://localhost:3001'
    const secret = 'tenant-key'
    const tagged = applyCampaignCtaLinks(html, [])

    const sendTo = (email: string) =>
      rewriteCtaLinksForRedirect(
        tagged.html,
        ctaClickUrlBuilder({ dbName: 'marketing_db', campaignId: '6b0c33bdba366d2625da213b', email, secret })
      )
    const wilson = sendTo('wilson@example.com')
    const ana = sendTo('ana@example.com')

    expect(hrefOf(wilson, 'Apply now')).toMatch(/^http:\/\/localhost:3001\/api\/v1\/cta-click\?token=/)
    expect(wilson).toContain('href="{{unsubscribe}}"')

    const clicks = [
      recordClick(hrefOf(wilson, 'Apply now'), tagged.links, secret),
      recordClick(hrefOf(wilson, 'Apply now'), tagged.links, secret),
      recordClick(hrefOf(ana, 'Apply now'), tagged.links, secret),
      recordClick(hrefOf(ana, 'Book a free call'), tagged.links, secret)
    ]
    expect(clicks[0]!.destination).toBe('https://example.com/apply?ref=hero-button')

    const report = buildCtaClickReport({ links: tagged.links, clicks, delivered: 2 })
    const row = (label: string) => report.links.find((link) => link.label === label)!

    expect(row('Apply now')).toMatchObject({ totalClicks: 3, uniqueClicks: 2 })
    expect(row('Book a free call')).toMatchObject({ totalClicks: 1, uniqueClicks: 1 })
    expect(row('Calculate my payment')).toMatchObject({ totalClicks: 0, uniqueClicks: 0 })
    expect(row('Summit')).toMatchObject({ totalClicks: 0, uniqueClicks: 0 })
    expect(report.links.some((link) => link.id === '__unrecorded')).toBe(false)
  })
})
