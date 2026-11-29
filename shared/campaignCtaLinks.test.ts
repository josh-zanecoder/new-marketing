import { describe, expect, it } from 'vitest'
import {
  CTA_UNRECORDED_ID,
  applyCampaignCtaLinks,
  rewriteCtaLinksForRedirect,
  attributeClick,
  buildCtaClickerCsv,
  buildCtaClickReport,
  displayClickedUrl,
  linkLabelForClick
} from './campaignCtaLinks'

const html = [
  '<a href="https://example.com/apply" title="Apply now">Apply</a>',
  '<a href="https://example.com/apply">Get a rate</a>',
  '<a href="https://example.com/unsubscribe?token=1">Unsubscribe</a>',
  '<a href="mailto:lo@example.com">Email us</a>',
  '<a href="{{unsubscribe}}">Leave</a>'
].join('')

describe('applyCampaignCtaLinks', () => {
  it('tags each web link, skips unsubscribe and mail links, and keeps ids on the next batch', () => {
    const first = applyCampaignCtaLinks(html, [])
    expect(first.links.map((link) => link.label)).toEqual(['Apply now', 'Get a rate'])
    expect(first.links.map((link) => link.href)).toEqual([
      'https://example.com/apply',
      'https://example.com/apply'
    ])
    expect(first.html).toContain('md_cta=c1')
    expect(first.html).toContain('md_cta=c2')
    expect(first.html).not.toContain('unsubscribe?token=1&amp;md_cta')
    expect(first.html).toContain('mailto:lo@example.com')

    const again = applyCampaignCtaLinks(html, first.links)
    expect(again.changed).toBe(false)
    expect(again.links.map((link) => link.id)).toEqual(['c1', 'c2'])
  })
})

describe('attributeClick', () => {
  const links = applyCampaignCtaLinks(html, []).links

  it('uses the tag when two buttons share an address', () => {
    expect(attributeClick(links, 'https://example.com/apply?md_cta=c2').id).toBe('c2')
    expect(attributeClick(links, 'https://example.com/apply').groupedByAddress).toBe(true)
    expect(attributeClick(links, 'https://example.com/apply').id).toBe('c1')
  })

  it('names the button for a contact activity row', () => {
    expect(linkLabelForClick(links, 'https://example.com/apply?md_cta=c1')).toBe('Apply now')
  })
})

describe('buildCtaClickReport', () => {
  const links = applyCampaignCtaLinks(html, []).links

  it('counts total and unique clicks, ranks the winner, and totals clicks per person across all links by default', () => {
    const clicks = [
      { email: 'A@x.com', link: 'https://example.com/apply?md_cta=c1', at: '2026-11-01T00:00:00.000Z' },
      { email: 'a@x.com', link: 'https://example.com/apply?md_cta=c1', at: '2026-11-02T00:00:00.000Z' },
      { email: 'a@x.com', link: 'https://example.com/apply?md_cta=c2', at: '2026-11-03T00:00:00.000Z' },
      { email: 'b@x.com', link: 'https://example.com/apply?md_cta=c2', at: '2026-11-01T00:00:00.000Z' },
      { email: 'c@x.com', link: 'https://example.com/unsubscribe', at: '2026-11-01T00:00:00.000Z' },
      { email: 'd@x.com', link: '', at: '2026-11-01T00:00:00.000Z' }
    ]
    const report = buildCtaClickReport({ links, delivered: 10, clicks })

    expect(report.links.map((row) => [row.label, row.totalClicks, row.uniqueClicks, row.clickRate])).toEqual([
      ['Get a rate', 2, 2, 20],
      ['Apply now', 2, 1, 10],
      ['Clicks with no link recorded', 1, 1, 10]
    ])
    expect(report.selectedId).toBe('')
    expect(report.clickers).toEqual([
      { email: 'a@x.com', clicks: 3, lastClickedAt: '2026-11-03T00:00:00.000Z' },
      { email: 'b@x.com', clicks: 1, lastClickedAt: '2026-11-01T00:00:00.000Z' },
      { email: 'd@x.com', clicks: 1, lastClickedAt: '2026-11-01T00:00:00.000Z' }
    ])
    expect(report.links.find((row) => row.id === CTA_UNRECORDED_ID)?.label).toBe(
      'Clicks with no link recorded'
    )

    const scoped = buildCtaClickReport({ links, delivered: 10, clicks, selectedId: 'c1' })
    expect(scoped.selectedId).toBe('c1')
    expect(scoped.clickers).toEqual([
      { email: 'a@x.com', clicks: 2, lastClickedAt: '2026-11-02T00:00:00.000Z' }
    ])
  })

  it('strips the tracking tag from the address that is shown', () => {
    expect(displayClickedUrl('https://Example.com/apply/?md_cta=c1#go')).toBe('https://example.com/apply')
  })
})

describe('rewriteCtaLinksForRedirect', () => {
  it('points only tagged buttons at the tracking address, one per button', () => {
    const html =
      '<a href="https://example.com/a">A</a><a href="https://example.com/b">B</a><a href="https://example.com/unsubscribe?x=1">Out</a>'
    const tagged = applyCampaignCtaLinks(html, []).html
    const out = rewriteCtaLinksForRedirect(tagged, (id) => `https://m.test/click?l=${id}`)
    expect(out).toContain('href="https://m.test/click?l=c1"')
    expect(out).toContain('href="https://m.test/click?l=c2"')
    expect(out).toContain('href="https://example.com/unsubscribe?x=1"')
  })

  it('leaves links alone when no tracking address is available', () => {
    const tagged = applyCampaignCtaLinks('<a href="https://example.com/a">A</a>', []).html
    expect(rewriteCtaLinksForRedirect(tagged, () => '')).toBe(tagged)
  })
})

describe('buildCtaClickerCsv', () => {
  it('lists each person with their assigned loan officer', () => {
    const csv = buildCtaClickerCsv([
      {
        name: 'Ada "A" Lovelace',
        email: 'ada@example.com',
        clicks: 2,
        lastClickedAt: '2026-11-29T12:00:00.000Z',
        ownerEmail: 'lo@example.com'
      }
    ])
    expect(csv).toBe(
      [
        'Name,Email,Clicks,Last clicked,Loan officer',
        '"Ada ""A"" Lovelace","ada@example.com","2","2026-11-29T12:00:00.000Z","lo@example.com"'
      ].join('\n')
    )
  })
})
