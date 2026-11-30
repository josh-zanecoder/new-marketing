/**
 * Buttons and links inside a campaign email, and how clicks attach to them.
 * Each http(s) link is tagged with `md_cta` when the email is sent, so two buttons
 * that open the same address stay separate. The tag is removed before the address is shown.
 */

export const CTA_CLICK_PARAM = 'md_cta'
export const CTA_UNRECORDED_ID = '__unrecorded'
export const CTA_OTHER_ID = '__other'
/** Tracking event written by our click redirect. It names the exact button. */
export const CTA_REDIRECT_CLICK_EVENT = 'cta_clicks'

export type CampaignCtaLink = {
  id: string
  label: string
  /** Address without the tracking tag. */
  href: string
}

export type CtaClickEvent = {
  email: string
  link: string
  at: string
}

export type CtaLinkStat = {
  id: string
  label: string
  href: string
  totalClicks: number
  uniqueClicks: number
  /** Unique clicks divided by delivered emails, 0–100. Null when nothing was delivered. */
  clickRate: number | null
  /** Clicks on this address could not be split across buttons that share it. */
  groupedByAddress: boolean
}

export type CtaClicker = {
  email: string
  clicks: number
  lastClickedAt: string
}

export type CtaClickerExportRow = {
  name: string
  email: string
  clicks: number
  lastClickedAt: string
  ownerEmail: string
}

/** CSV of people who clicked, including their assigned loan officer, for follow-up. */
export function buildCtaClickerCsv(rows: CtaClickerExportRow[]): string {
  const header = ['Name', 'Email', 'Clicks', 'Last clicked', 'Loan officer']
  const lines = rows.map((row) =>
    [row.name, row.email, String(row.clicks), row.lastClickedAt, row.ownerEmail]
      .map((value) => `"${value.replace(/"/g, '""')}"`)
      .join(',')
  )
  return [header.join(','), ...lines].join('\n')
}

const ANCHOR_RE = /<a\b[^>]*>[\s\S]*?<\/a\s*>/gi
const LABEL_MAX = 80

function decodeHref(raw: string): string {
  return raw.replace(/&amp;/g, '&').trim()
}

function isStampableHref(raw: string): boolean {
  if (!raw || raw.includes('{{') || /unsubscribe/i.test(raw)) return false
  if (/^(mailto|tel|javascript|data):/i.test(raw)) return false
  try {
    const url = new URL(raw)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

function labelFromAnchor(anchor: string, index: number): string {
  const open = anchor.match(/^<a\b[^>]*>/i)?.[0] ?? ''
  const title =
    /\btitle\s*=\s*"([^"]*)"/i.exec(open)?.[1] || /\btitle\s*=\s*'([^']*)'/i.exec(open)?.[1] || ''
  const words = anchor
    .replace(/^<a\b[^>]*>/i, '')
    .replace(/<\/a\s*>$/i, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#9654;/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const label = (title || words).slice(0, LABEL_MAX).trim()
  return label || `Link ${index}`
}

function hrefFromAnchor(anchor: string): string {
  const open = anchor.match(/^<a\b[^>]*>/i)?.[0] ?? ''
  const match = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(open)
  return decodeHref(match?.[1] ?? match?.[2] ?? match?.[3] ?? '')
}

function replaceAnchorHref(anchor: string, nextHref: string): string {
  const safe = nextHref.replace(/&/g, '&amp;').replace(/"/g, '%22')
  if (/\bhref\s*=/i.test(anchor)) {
    return anchor.replace(/\bhref\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/i, `href="${safe}"`)
  }
  return anchor.replace(/^<a\b/i, `<a href="${safe}"`)
}

/** Address used for display and for matching clicks that were not tagged. */
export function displayClickedUrl(raw: string): string {
  const value = decodeHref(String(raw || '').trim())
  if (!value) return ''
  try {
    const url = new URL(value)
    url.searchParams.delete(CTA_CLICK_PARAM)
    url.hash = ''
    const path = url.pathname.replace(/\/+$/, '') || '/'
    url.pathname = path
    return url.toString()
  } catch {
    return value
  }
}

export function ctaIdFromClickedUrl(raw: string): string {
  const value = decodeHref(String(raw || '').trim())
  if (!value) return ''
  try {
    return new URL(value).searchParams.get(CTA_CLICK_PARAM)?.trim() || ''
  } catch {
    return ''
  }
}

type AnchorHit = { anchor: string; href: string; label: string }

function listStampableAnchors(html: string): AnchorHit[] {
  const hits: AnchorHit[] = []
  for (const match of html.matchAll(ANCHOR_RE)) {
    const anchor = match[0]
    const href = hrefFromAnchor(anchor)
    if (!isStampableHref(href)) continue
    hits.push({ anchor, href: displayClickedUrl(href), label: labelFromAnchor(anchor, hits.length + 1) })
  }
  return hits
}

/**
 * Tag each button with a stable id and return the list to store on the campaign.
 * Pass the list saved earlier so a later send batch keeps the same ids.
 */
export function applyCampaignCtaLinks(
  html: string,
  saved: CampaignCtaLink[] | null | undefined
): { html: string; links: CampaignCtaLink[]; changed: boolean } {
  const hits = listStampableAnchors(html)
  const prior = Array.isArray(saved) ? saved : []
  const links: CampaignCtaLink[] = hits.map((hit, index) => {
    const existing = prior[index]
    if (existing?.id) return { id: existing.id, label: hit.label || existing.label, href: hit.href }
    return { id: `c${index + 1}`, label: hit.label, href: hit.href }
  })
  const changed = links.length !== prior.length || links.some((link, index) => prior[index]?.id !== link.id)

  let cursor = 0
  const nextHtml = html.replace(ANCHOR_RE, (anchor) => {
    const href = hrefFromAnchor(anchor)
    if (!isStampableHref(href)) return anchor
    const link = links[cursor]
    cursor += 1
    if (!link) return anchor
    const url = new URL(displayClickedUrl(href))
    url.searchParams.set(CTA_CLICK_PARAM, link.id)
    return replaceAnchorHref(anchor, url.toString())
  })

  return { html: nextHtml, links, changed }
}

/**
 * Point each tagged button at a tracking address (one per recipient).
 * `buildUrl` gets the button id and returns the replacement address, or '' to leave the link alone.
 */
export function rewriteCtaLinksForRedirect(html: string, buildUrl: (linkId: string) => string): string {
  return html.replace(ANCHOR_RE, (anchor) => {
    const id = ctaIdFromClickedUrl(hrefFromAnchor(anchor))
    if (!id) return anchor
    const next = buildUrl(id)
    return next ? replaceAnchorHref(anchor, next) : anchor
  })
}

/** Read buttons from HTML that was never tagged (campaigns sent before this feature). */
export function extractCampaignCtaLinks(html: string): CampaignCtaLink[] {
  return applyCampaignCtaLinks(html, []).links
}

function isClickableLink(raw: string): boolean {
  const value = String(raw || '').trim()
  if (!value) return false
  return !/unsubscribe/i.test(value)
}

/**
 * Which stored button a click belongs to.
 * Tagged clicks go to that button. Untagged clicks go to the only button with that address,
 * or the first one when several buttons share it.
 */
export function attributeClick(links: CampaignCtaLink[], rawUrl: string): {
  id: string
  groupedByAddress: boolean
} {
  const url = String(rawUrl || '').trim()
  if (!url || !isClickableLink(url)) return { id: '', groupedByAddress: false }
  const tagged = ctaIdFromClickedUrl(url)
  if (tagged && links.some((link) => link.id === tagged)) {
    return { id: tagged, groupedByAddress: false }
  }
  const href = displayClickedUrl(url)
  const matches = links.filter((link) => displayClickedUrl(link.href) === href)
  if (matches.length === 1) return { id: matches[0]!.id, groupedByAddress: false }
  if (matches.length > 1) return { id: matches[0]!.id, groupedByAddress: true }
  return { id: CTA_OTHER_ID, groupedByAddress: false }
}

export function linkLabelForClick(links: CampaignCtaLink[], rawUrl: string): string {
  const url = String(rawUrl || '').trim()
  if (!url) return ''
  const { id } = attributeClick(links, url)
  const found = links.find((link) => link.id === id)
  if (found) return found.label
  return displayClickedUrl(url)
}

function rate(unique: number, delivered: number): number | null {
  if (delivered <= 0) return null
  return Math.round((unique / delivered) * 1000) / 10
}

/**
 * Ranked button rows plus the people who clicked them.
 * When `selectedId` is given, `clickers` is scoped to that button; otherwise it sums across all buttons.
 * Clicks with no address become their own row. Unsubscribe clicks are left out.
 */
export function buildCtaClickReport(params: {
  links: CampaignCtaLink[]
  clicks: CtaClickEvent[]
  delivered: number
  selectedId?: string | null
}): {
  delivered: number
  links: CtaLinkStat[]
  selectedId: string
  clickers: CtaClicker[]
} {
  const groupedIds = new Set<string>()
  const byId = new Map<string, CtaClickEvent[]>()

  for (const click of params.clicks) {
    const email = click.email.trim().toLowerCase()
    if (!email || !email.includes('@')) continue
    const url = String(click.link || '').trim()
    if (url && !isClickableLink(url)) continue
    const attributed = url
      ? attributeClick(params.links, url)
      : { id: CTA_UNRECORDED_ID, groupedByAddress: false }
    if (!attributed.id) continue
    const id =
      attributed.id === CTA_OTHER_ID
        ? `${CTA_OTHER_ID}:${displayClickedUrl(url)}`
        : attributed.id
    if (attributed.groupedByAddress) groupedIds.add(id)
    const row = { ...click, email }
    const list = byId.get(id) ?? []
    list.push(row)
    byId.set(id, list)
  }

  const stats: CtaLinkStat[] = params.links.map((link) => {
    const rows = byId.get(link.id) ?? []
    const unique = new Set(rows.map((row) => row.email)).size
    return {
      id: link.id,
      label: link.label,
      href: displayClickedUrl(link.href),
      totalClicks: rows.length,
      uniqueClicks: unique,
      clickRate: rate(unique, params.delivered),
      groupedByAddress: groupedIds.has(link.id)
    }
  })

  for (const [id, rows] of byId) {
    if (!id.startsWith(`${CTA_OTHER_ID}:`)) continue
    const href = id.slice(CTA_OTHER_ID.length + 1)
    const unique = new Set(rows.map((row) => row.email)).size
    stats.push({
      id,
      label: href || 'Other link',
      href,
      totalClicks: rows.length,
      uniqueClicks: unique,
      clickRate: rate(unique, params.delivered),
      groupedByAddress: false
    })
  }

  const missing = byId.get(CTA_UNRECORDED_ID) ?? []
  if (missing.length) {
    const unique = new Set(missing.map((row) => row.email)).size
    stats.push({
      id: CTA_UNRECORDED_ID,
      label: 'Clicks with no link recorded',
      href: '',
      totalClicks: missing.length,
      uniqueClicks: unique,
      clickRate: rate(unique, params.delivered),
      groupedByAddress: false
    })
  }

  const bucket = (row: CtaLinkStat) => (row.id === CTA_UNRECORDED_ID ? 1 : 0)
  stats.sort(
    (a, b) =>
      b.uniqueClicks - a.uniqueClicks ||
      b.totalClicks - a.totalClicks ||
      bucket(a) - bucket(b) ||
      a.label.localeCompare(b.label)
  )

  const selectedId =
    (params.selectedId && stats.some((row) => row.id === params.selectedId) && params.selectedId) ||
    ''
  const selectedClicks = selectedId
    ? (byId.get(selectedId) ?? [])
    : [...byId.values()].flat()
  const clickersByEmail = new Map<string, CtaClicker>()
  for (const click of selectedClicks) {
    const current = clickersByEmail.get(click.email)
    if (!current) {
      clickersByEmail.set(click.email, { email: click.email, clicks: 1, lastClickedAt: click.at })
      continue
    }
    current.clicks += 1
    if (click.at > current.lastClickedAt) current.lastClickedAt = click.at
  }
  const clickers = [...clickersByEmail.values()].sort(
    (a, b) => b.clicks - a.clicks || b.lastClickedAt.localeCompare(a.lastClickedAt)
  )

  return { delivered: params.delivered, links: stats, selectedId, clickers }
}
