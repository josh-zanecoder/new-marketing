/**
 * LO email signature appended at campaign send when `allowTenantLoEmailSignature` is on.
 * Tenants may store a full HTML template with {{lo.*}} merge tokens; missing template
 * falls back to the built-in Sistar mockup layout.
 */

import {
  LO_EMAIL_SIGNATURE_PUBLIC_ASSET_PATHS,
  loEmailSignaturePublicSrcForSocialAlt
} from './emailLoSignatureAssets'
import { formatUsPhoneNumber } from './utils/formatUsPhoneNumber'

export const EMAIL_LO_SIGNATURE_MARKER = 'data-marketing-lo-signature'

export const LO_EMAIL_SIGNATURE_TITLE = 'Loan Officer'

export const LO_EMAIL_SIGNATURE_COMPANY = 'Sistar Mortgage'

/**
 * Sistar emblem only (no wordmark).
 * Same-origin public path for admin preview; send rewrites to HTTPS GCS (Gmail blocks data: URIs).
 */
export const LO_EMAIL_SIGNATURE_LOGO_URL = LO_EMAIL_SIGNATURE_PUBLIC_ASSET_PATHS.logo

export const LO_EMAIL_SIGNATURE_APPLY_URL = 'https://www.sistarmortgage.com/apply'

/** Brand red from the Sistar signature mockup. */
export const LO_EMAIL_SIGNATURE_BRAND_RED = '#9b1c1c'

/**
 * Brand social destinations for the LO signature icons.
 */
export const LO_EMAIL_SIGNATURE_SOCIAL = {
  facebook: 'https://www.facebook.com/sistarmortgage',
  twitter: 'https://twitter.com/sistarmortgage',
  linkedin: 'https://www.linkedin.com/company/sistar-mortgage',
  instagram: 'https://www.instagram.com/sistar_mortgage_company/'
} as const

/** Spaced WARNING! (brand red) + advisory title (grey) — matches Sistar mockup tracking. */
export const LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_WARNING = 'W A R N I N G!'
export const LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_REST =
  'W I R E   F R A U D   A D V I S O R Y'
/** Full heading string (legacy / plain-text). */
export const LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING =
  `${LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_WARNING}  ${LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_REST}`

export const LO_EMAIL_SIGNATURE_WIRE_FRAUD_LEAD =
  'Sistar Mortgage will never ask you to pay by wiring money.'

export const LO_EMAIL_SIGNATURE_WIRE_FRAUD_BODY =
  'Wire fraud and email hacking/phishing attacks are on the rise! If you have an escrow or closing transaction with us and you receive an email containing wire transfer instructions, DO NOT RESPOND TO THE EMAIL! Instead, call your escrow/closer immediately using previously known contact information and NOT information provided in the email, to verify the information prior to sending funds.'

export const LO_EMAIL_SIGNATURE_CONFIDENTIALITY_HEADING = 'CONFIDENTIALITY NOTICE:'

export const LO_EMAIL_SIGNATURE_CONFIDENTIALITY_BODY =
  "This email transmission, its' contents and attachments may contain privileged, private, and confidential information, and is intended only for the use of the individual(s) or entity named above. If you are not the intended recipient, you are hereby notified that any dissemination, disclosure, distribution or copying of this communication is strictly prohibited. If you have received this communication in error, please promptly notify the sender by reply email and destroy the original message."

/** Apply Here button — soft rounded rect (mockup ~8px), not a full pill. */
export function getLoEmailSignatureApplyButtonStyle(brandRed: string = LO_EMAIL_SIGNATURE_BRAND_RED): string {
  return [
    'display:inline-block',
    'padding:10px 28px',
    `background:${brandRed}`,
    'color:#ffffff',
    'text-decoration:none',
    'border-radius:8px',
    'font-family:Arial,Helvetica,sans-serif',
    'font-size:14px',
    'font-weight:700',
    'line-height:1.2',
    'border:0',
    'mso-padding-alt:10px 28px'
  ].join(';')
}

function wireFraudHeadingHtml(brandRed: string): string {
  return [
    `<div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;font-weight:700;line-height:1.45;letter-spacing:0.08em;">`,
    `<span style="color:${brandRed};">${escapeHtml(LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_WARNING)}</span>`,
    `<span style="color:#6b7280;">&nbsp;&nbsp;${escapeHtml(LO_EMAIL_SIGNATURE_WIRE_FRAUD_HEADING_REST)}</span>`,
    `</div>`
  ].join('')
}

function wireFraudBodyHtml(): string {
  const escaped = escapeHtml(LO_EMAIL_SIGNATURE_WIRE_FRAUD_BODY)
  // Placeholder so the standalone "NOT" replace does not nest inside the phrase.
  const withPhrase = escaped.replace(
    /DO NOT RESPOND TO THE EMAIL!/g,
    '___DO_NOT_RESPOND___'
  )
  return withPhrase
    .replace(/\bNOT\b/g, '<strong style="font-weight:700;color:#374151;">NOT</strong>')
    .replace(
      /___DO_NOT_RESPOND___/g,
      '<strong style="font-weight:700;color:#374151;">DO NOT RESPOND TO THE EMAIL!</strong>'
    )
}

/** Max stored HTML length for a tenant signature template. */
export const LO_EMAIL_SIGNATURE_HTML_MAX_LENGTH = 100_000

/** Merge tokens available in the admin HTML template. */
export const LO_EMAIL_SIGNATURE_MERGE_TOKENS = [
  { token: '{{lo.name}}', label: 'LO name', description: 'From sender display name' },
  { token: '{{lo.title}}', label: 'Title', description: 'Defaults to Loan Officer' },
  { token: '{{lo.nmls}}', label: 'NMLS #', description: 'Number only; empty when unknown' },
  {
    token: '{{lo.nmlsLine}}',
    label: 'NMLS line',
    description: 'Full “NMLS: #…” line, or empty when unknown'
  },
  { token: '{{lo.phone}}', label: 'Phone', description: 'Empty when unknown' },
  {
    token: '{{lo.phoneLine}}',
    label: 'Phone line',
    description: 'Always shows the “p:” row; number included when known'
  },
  { token: '{{lo.email}}', label: 'Email', description: 'From sender address' },
  { token: '{{lo.phoneTel}}', label: 'Phone (tel:)', description: 'Digits-only for tel: links' }
] as const

export type LoEmailSignatureProfile = {
  name: string
  title?: string
  phone?: string
  email?: string
  nmls?: string
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function trimField(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Persist admin HTML: trim; empty → null (use built-in default). */
export function normalizeLoEmailSignatureHtmlInput(raw: unknown): string | null {
  if (raw == null) return null
  if (typeof raw !== 'string') {
    throw new Error('loEmailSignatureHtml must be a string or null')
  }
  const trimmed = raw.trim()
  if (!trimmed) return null
  if (trimmed.length > LO_EMAIL_SIGNATURE_HTML_MAX_LENGTH) {
    throw new Error(
      `loEmailSignatureHtml must be at most ${LO_EMAIL_SIGNATURE_HTML_MAX_LENGTH} characters`
    )
  }
  return trimmed
}

export function parseLoEmailSignatureHtml(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const trimmed = raw.trim()
  return trimmed || null
}

/** Build profile from resolved From sender + optional LO snapshot (owner / operator). */
export function buildLoEmailSignatureProfile(input: {
  sender: { name?: string; email?: string }
  lo?: {
    firstName?: string
    lastName?: string
    email?: string
    phone?: string
    nmls?: string
  } | null
}): LoEmailSignatureProfile | null {
  const senderEmail = trimField(input.sender.email).toLowerCase()
  const loEmail = trimField(input.lo?.email).toLowerCase()
  const email = (loEmail.includes('@') ? loEmail : senderEmail).toLowerCase()
  const fromParts = [trimField(input.lo?.firstName), trimField(input.lo?.lastName)]
    .filter(Boolean)
    .join(' ')
  const name = trimField(input.sender.name) || fromParts || email
  if (!name && !email) return null
  const phone = trimField(input.lo?.phone)
  const nmls = trimField(input.lo?.nmls)
  return {
    name: name || email,
    title: LO_EMAIL_SIGNATURE_TITLE,
    ...(phone ? { phone } : {}),
    ...(email.includes('@') ? { email } : {}),
    ...(nmls ? { nmls } : {})
  }
}

export function htmlHasLoEmailSignature(html: string): boolean {
  return html.includes(EMAIL_LO_SIGNATURE_MARKER)
}

function socialIconCell(
  label: string,
  href: string,
  iconSrc: string
): string {
  const url = trimField(href)
  if (!url) return ''
  return [
    `<td style="padding:0 6px 0 0;vertical-align:middle;width:28px;">`,
    `<a href="${escapeHtml(url)}" style="display:inline-block;width:22px;height:22px;text-decoration:none;border:0;outline:none;line-height:0;" title="${escapeHtml(label)}">`,
    `<img src="${iconSrc}" alt="${escapeHtml(label)}" width="22" height="22" style="display:block;width:22px;height:22px;border:0;" />`,
    `</a>`,
    `</td>`
  ].join('')
}

const SOCIAL_HREF_BY_LABEL: Record<string, string> = {
  Facebook: LO_EMAIL_SIGNATURE_SOCIAL.facebook,
  Twitter: LO_EMAIL_SIGNATURE_SOCIAL.twitter,
  LinkedIn: LO_EMAIL_SIGNATURE_SOCIAL.linkedin,
  Instagram: LO_EMAIL_SIGNATURE_SOCIAL.instagram
}

/** Keep social icon PNGs current (public paths; send hosts to HTTPS). */
export function syncLoEmailSignatureSocialIcons(html: string): string {
  return String(html ?? '').replace(/<img\b[^>]*>/gi, (tag) => {
    const altMatch = /\balt\s*=\s*["']([^"']+)["']/i.exec(tag)
    const alt = altMatch?.[1]
    const nextSrc = alt ? loEmailSignaturePublicSrcForSocialAlt(alt) : undefined
    if (!nextSrc || !/\bsrc\s*=\s*["'][^"']*["']/i.test(tag)) return tag
    return tag.replace(/\bsrc\s*=\s*["'][^"']*["']/i, `src="${nextSrc}"`)
  })
}

/**
 * Rewrite social `<a title="…">` hrefs to current brand URLs.
 * Drops any social whose destination is empty.
 */
export function syncLoEmailSignatureSocialHrefs(html: string): string {
  let out = String(html ?? '')
  out = out.replace(
    /<a\b([^>]*\btitle\s*=\s*["'](Facebook|Twitter|LinkedIn|Instagram)["'][^>]*)>/gi,
    (_full, attrs: string, label: string) => {
      const canonical = SOCIAL_HREF_BY_LABEL[label] ?? ''
      const href = trimField(canonical)
      if (!href) return '<!-- lo-sig-social-omitted -->'
      if (/\bhref\s*=\s*["'][^"']*["']/i.test(attrs)) {
        const nextAttrs = attrs.replace(
          /\bhref\s*=\s*["'][^"']*["']/i,
          `href="${escapeHtml(href)}"`
        )
        return `<a${nextAttrs}>`
      }
      return `<a href="${escapeHtml(href)}"${attrs}>`
    }
  )
  // Drop the table cell around an omitted social link (empty destination).
  out = out.replace(
    /<td\b[^>]*>\s*<!-- lo-sig-social-omitted -->[\s\S]*?<\/td>/gi,
    ''
  )
  // Custom templates may use alt=Instagram without title — strip when no live URL.
  if (!trimField(LO_EMAIL_SIGNATURE_SOCIAL.instagram)) {
    out = out.replace(
      /<td\b[^>]*>\s*<a\b[^>]*>\s*<img\b[^>]*\balt\s*=\s*["']Instagram["'][^>]*>\s*<\/a>\s*<\/td>/gi,
      ''
    )
  }
  return out
}

/**
 * Keep logo top-aligned and flush to a continuous divider.
 * Use border-right on the logo cell (img only) — Gmail gaps border-left on nested text cells,
 * and a separate bgcolor spacer leaves a visible white gap beside the mark.
 */
export function syncLoEmailSignatureLogoPlacement(html: string): string {
  const red = LO_EMAIL_SIGNATURE_BRAND_RED
  let out = String(html ?? '')
  const logoUrl = LO_EMAIL_SIGNATURE_LOGO_URL
  const company = LO_EMAIL_SIGNATURE_COMPANY
  out = out.replace(/<img\b[^>]*>/gi, (tag) => {
    const altMatch = /\balt\s*=\s*["']([^"']+)["']/i.exec(tag)
    if (altMatch?.[1] !== company || !/\bsrc\s*=\s*["'][^"']*["']/i.test(tag)) return tag
    return tag.replace(/\bsrc\s*=\s*["'][^"']*["']/i, `src="${logoUrl}"`)
  })
  // Drop legacy spacer columns (they sit away from the logo and look like a gap).
  out = out.replace(
    /<td\b[^>]*(?:bgcolor\s*=\s*["']?#9b1c1c["']?|background-color\s*:\s*#9b1c1c)[^>]*>\s*(?:&nbsp;|\u00a0|\s)*<\/td>/gi,
    ''
  )
  // border-left on the text cell → padding only (line moves to logo border-right).
  out = out.replace(
    /(<td\b[^>]*style="[^"]*?)border-left\s*:\s*2px\s+solid\s*[^;"]+;?\s*/gi,
    '$1'
  )
  // Logo cell: fixed 74px — never allow content cell width:100% to crush it.
  out = out.replace(
    /(<td\b[^>]*style=")([^"]*)("[^>]*>\s*<img\b[^>]*width="72")/i,
    (_m, open: string, style: string, close: string) => {
      let next = style
        .replace(/vertical-align\s*:\s*[^;]+;?/gi, '')
        .replace(/padding(?:-right)?\s*:\s*[^;]+;?/gi, '')
        .replace(/(?:^|;)\s*min-width\s*:\s*[^;]+;?/gi, ';')
        .replace(/(?:^|;)\s*max-width\s*:\s*[^;]+;?/gi, ';')
        .replace(/(?:^|;)\s*width\s*:\s*[^;]+;?/gi, ';')
        .replace(/border-right\s*:\s*[^;]+;?/gi, '')
        .replace(/^;+|;+$/g, '')
        .replace(/;;+/g, ';')
      next =
        `vertical-align:top;width:74px;min-width:74px;max-width:74px;padding:0 8px 0 0;border-right:2px solid ${red};${next}`.replace(
          /;;+/g,
          ';'
        )
      return `${open}${next}${close}`
    }
  )
  // Logo img: fixed 72px (max-width:100% shrinks to 0 when the cell is crushed).
  out = out.replace(/<img\b[^>]*alt="Sistar Mortgage"[^>]*>/gi, (tag) => {
    let next = tag
    if (/\bstyle="/i.test(next)) {
      next = next.replace(/\bstyle="[^"]*"/i, () => {
        return `style="display:block;border:0;outline:none;width:72px;height:72px;min-width:72px;max-width:72px;"`
      })
    } else {
      next = next.replace(/\/?>$/, ' style="display:block;border:0;outline:none;width:72px;height:72px;min-width:72px;max-width:72px;" />')
    }
    if (!/\bwidth\s*=/i.test(next)) {
      next = next.replace(/<img\b/i, '<img width="72" height="72"')
    }
    return next
  })
  // Strip width:100% from the text cell beside the logo (Gmail collapses the logo column).
  out = out.replace(
    /(<img\b[^>]*width="72"[^>]*>\s*<\/td>\s*<td\b[^>]*style=")([^"]*)(")/i,
    (_m, open: string, style: string, close: string) => {
      const next = style
        .replace(/(?:^|;)\s*width\s*:\s*100%;?/gi, ';')
        .replace(/(?:^|;)\s*max-width\s*:\s*100%;?/gi, ';')
        .replace(/;;+/g, ';')
        .replace(/^;+|;+$/g, '')
      return `${open}${next}${close}`
    }
  )
  // Identity table: fixed layout so width:100% actually fills the column in Gmail.
  out = out.replace(
    /(<table\b[^>]*style=")([^"]*)("[^>]*>\s*<tr>\s*<td\b[^>]*width="74")/i,
    (_m, open: string, style: string, close: string) => {
      let next = style.replace(/table-layout\s*:\s*[^;]+;?/gi, '')
      next = `table-layout:fixed;${next}`.replace(/;;+/g, ';')
      return `${open}${next}${close}`
    }
  )
  return out
}

/** Accept common email columns including narrow mobile-oriented templates. */
export const LO_EMAIL_SIGNATURE_TEMPLATE_WIDTH_MIN_PX = 320
export const LO_EMAIL_SIGNATURE_TEMPLATE_WIDTH_MAX_PX = 800

function parseEmailWidthPx(raw: string | number | null | undefined): number | null {
  if (raw == null || raw === '') return null
  const n = Math.round(Number(raw))
  if (
    !Number.isFinite(n) ||
    n < LO_EMAIL_SIGNATURE_TEMPLATE_WIDTH_MIN_PX ||
    n > LO_EMAIL_SIGNATURE_TEMPLATE_WIDTH_MAX_PX
  ) {
    return null
  }
  return n
}

/**
 * True when rendered signature HTML is safe for fluid / narrow template columns:
 * logo column cannot be crushed, wrapper fills the campaign width, CTA/legal are 100%.
 */
export function isLoEmailSignatureLayoutResponsive(html: string): boolean {
  const source = String(html ?? '')
  if (!source || !htmlHasLoEmailSignature(source)) return false
  if (!/min-width:\s*74px/i.test(source)) return false
  if (!/min-width:\s*72px/i.test(source)) return false
  if (!/alt="Sistar Mortgage"/i.test(source)) return false
  if (!/width="100%"/i.test(source)) return false
  // Content cell beside logo must not claim width:100% (Gmail crushes logo to 0).
  if (/width="72"[\s\S]*?<\/td>\s*<td[^>]*style="[^"]*width:\s*100%/i.test(source)) return false
  // Corrupt max-width leftover from bad width: replaces.
  if (/max-"/i.test(source)) return false
  // CTA / legal block must fill the wrapper.
  if (
    !/<table[^>]*width="100%"[^>]*>[\s\S]*Apply Here[\s\S]*CONFIDENTIALITY NOTICE:/i.test(source)
  ) {
    return false
  }
  return true
}

function widthPxFromTableTag(tag: string): number | null {
  return (
    parseEmailWidthPx(/\bwidth\s*=\s*["']?(\d{3,4})["']?/i.exec(tag)?.[1]) ??
    parseEmailWidthPx(/\bmax-width\s*:\s*(\d{3,4})px/i.exec(tag)?.[1]) ??
    parseEmailWidthPx(/\bwidth\s*:\s*(\d{3,4})px/i.exec(tag)?.[1])
  )
}

/** True when a table is explicitly fluid (100%) with no fixed px column in range. */
function tableTagIsFluidPercent(tag: string): boolean {
  if (widthPxFromTableTag(tag) != null) return false
  return (
    /\bwidth\s*=\s*["']?100%["']?/i.test(tag) ||
    /\b(?:max-)?width\s*:\s*100%/i.test(tag)
  )
}

/**
 * Read the campaign email’s content column width so the signature can match it.
 *
 * - Centered card (`email-container` / `margin:0 auto` at 600–720px) → that px
 * - Full-bleed shell (`email-container` at 100%) → null (fluid wrapper; ignore nested 600px heroes)
 * - Otherwise vote among *table* widths only (never img max-widths)
 */
export function detectEmailTemplateContentWidthPx(html: string): number | null {
  const source = String(html ?? '')
  if (!source) return null

  // 1) Explicit email-container (builder / Atelier outer column).
  let sawEmailContainer = false
  for (const m of source.matchAll(/<table\b[^>]*>/gi)) {
    const tag = m[0]
    if (!/email-container/i.test(tag)) continue
    sawEmailContainer = true
    const w = widthPxFromTableTag(tag)
    if (w != null) return w
    // Full-bleed: container is 100% — do not inherit nested hero/table px.
    if (tableTagIsFluidPercent(tag)) return null
  }
  // email-container present but no readable width → treat as unknown/fluid.
  if (sawEmailContainer) return null

  // 2) Centered outer column (margin:0 auto + width) — typical uploaded templates.
  for (const m of source.matchAll(/<table\b[^>]*>/gi)) {
    const tag = m[0]
    if (!/margin\s*:\s*0\s+auto/i.test(tag)) continue
    const w = widthPxFromTableTag(tag)
    if (w != null) return w
  }

  // 3) Frequency vote among TABLE tags only (ignore img max-width:600px heroes).
  const counts = new Map<number, number>()
  const bump = (raw: string | undefined, weight = 1) => {
    const n = parseEmailWidthPx(raw)
    if (n == null) return
    counts.set(n, (counts.get(n) ?? 0) + weight)
  }

  for (const m of source.matchAll(/<table\b[^>]*>/gi)) {
    const tag = m[0]
    // Skip fluid shells so they don't dilute; only count fixed column tables.
    if (tableTagIsFluidPercent(tag)) continue
    const widthAttr = /\bwidth\s*=\s*["']?(\d{3,4})["']?/i.exec(tag)
    bump(widthAttr?.[1], /role\s*=\s*["']presentation["']/i.test(tag) ? 2 : 1)
    const styleWidth = /\b(?:max-)?width\s*:\s*(\d{3,4})px/gi
    let sm: RegExpExecArray | null
    while ((sm = styleWidth.exec(tag))) bump(sm[1], 2)
  }

  if (!counts.size) return null
  let best: number | null = null
  let bestScore = -1
  for (const [width, score] of counts) {
    if (score > bestScore || (score === bestScore && best != null && width > best)) {
      best = width
      bestScore = score
    }
  }
  return best
}

/**
 * Wrap the signature so it matches the campaign content column.
 *
 * Signature is inserted as a *sibling* after `.email-container` (never inside it),
 * so without this wrapper it sits in the full-bleed outer cell and Gmail shrink-wraps
 * the LO block while legal text expands to a third width.
 *
 * When `contentWidthPx` is known (e.g. 600 / 640 from the template):
 *   outer 100% + td align=center → inner width=N + style width:100%;max-width:Npx
 * Desktop: same centered island as the campaign card.
 * Mobile / narrow clients: width:100% shrinks with the viewport (no hard lock).
 *
 * When detection returns null, stay fluid at 100% (no fake 600).
 */
export function wrapLoEmailSignatureToTemplateWidth(
  signatureHtml: string,
  contentWidthPx: number | null
): string {
  const inner = String(signatureHtml ?? '').trim()
  if (!inner) return inner

  const widthPx = parseEmailWidthPx(contentWidthPx)
  if (widthPx == null) {
    return [
      `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;max-width:100%;border-collapse:collapse;margin:0;padding:0;">`,
      `<tr>`,
      `<td align="left" style="width:100%;max-width:100%;padding:0;margin:0;">`,
      inner,
      `</td>`,
      `</tr>`,
      `</table>`
    ].join('')
  }

  // Parent td align=center (not margin:auto alone) — same centering pattern as
  // grapes / Havenly shells; Outlook honors width="N", Gmail/iOS honor max-width.
  return [
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;max-width:100%;border-collapse:collapse;margin:0;padding:0;">`,
    `<tr>`,
    `<td align="center" style="width:100%;max-width:100%;padding:0;margin:0;">`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="${widthPx}" style="width:100%;max-width:${widthPx}px;border-collapse:collapse;margin:0;padding:0;">`,
    `<tr>`,
    `<td align="left" style="width:100%;max-width:100%;padding:0;margin:0;">`,
    inner,
    `</td>`,
    `</tr>`,
    `</table>`,
    `</td>`,
    `</tr>`,
    `</table>`
  ].join('')
}

/**
 * Drop legacy fixed column caps on the signature root so legal/CTA fill the
 * detected template wrapper. The wrapper owns the column width (600 / 640 / …).
 */
export function syncLoEmailSignatureLayout(html: string): string {
  let out = String(html ?? '')
    // Legacy default used a hard 560px legal/CTA column.
    .replace(/max-width\s*:\s*560px;?/gi, '')
    .replace(/width\s*:\s*560px;?/gi, '')
  // Marker root must fill the wrapper column (Gmail shrink-wraps bare content otherwise).
  out = out.replace(
    new RegExp(
      `(<div\\b[^>]*${EMAIL_LO_SIGNATURE_MARKER}\\s*=\\s*["']?1["']?[^>]*style=")([^"]*)(")`,
      'i'
    ),
    (_m, open: string, style: string, close: string) => {
      let next = style
        .replace(/max-width\s*:\s*\d+px;?/gi, '')
        .replace(/(?:^|;)\s*width\s*:\s*\d+px;?/gi, ';')
      if (!/width\s*:\s*100%/i.test(next)) next = `width:100%;${next}`
      if (!/max-width\s*:\s*100%/i.test(next)) next = `max-width:100%;${next}`
      if (!/box-sizing\s*:/i.test(next)) next = `box-sizing:border-box;${next}`
      return `${open}${next.replace(/;;+/g, ';')}${close}`
    }
  )
  return out
}

/** Refresh Apply Here + wire-fraud heading markup to the current mockup styles. */
export function syncLoEmailSignatureCtaAndLegal(html: string): string {
  const red = LO_EMAIL_SIGNATURE_BRAND_RED
  const applyStyle = getLoEmailSignatureApplyButtonStyle(red)
  let out = String(html ?? '')
  out = out.replace(
    /<a\b([^>]*\bhref="[^"]*apply[^"]*"[^>]*)style="[^"]*"([^>]*)>\s*Apply Here\s*<\/a>/gi,
    `<a$1style="${applyStyle}"$2>Apply Here</a>`
  )
  out = out.replace(
    /<a\b([^>]*)style="[^"]*"([^>]*\bhref="[^"]*apply[^"]*"[^>]*)>\s*Apply Here\s*<\/a>/gi,
    `<a$1style="${applyStyle}"$2>Apply Here</a>`
  )
  // Any WARNING / WIRE FRAUD ADVISORY heading → red WARNING + grey rest (mockup).
  out = out.replace(
    /<div\b[^>]*>\s*(?:<span\b[^>]*>\s*)?W\s*A\s*R\s*N\s*I\s*N\s*G!?[\s\S]*?A\s*D\s*V\s*I\s*S\s*O\s*R\s*Y\s*(?:<\/span>\s*)?<\/div>/i,
    wireFraudHeadingHtml(red)
  )
  // Force brand-red on a lone WARNING span if a custom template still greys it.
  out = out.replace(
    /(<span\b[^>]*style=")([^"]*)("[^>]*>\s*W\s*A\s*R\s*N\s*I\s*N\s*G!?)/gi,
    (_m, open: string, style: string, close: string) => {
      let next = style.replace(/color\s*:\s*[^;]+;?/gi, '')
      next = `color:${red};${next}`.replace(/;;+/g, ';')
      return `${open}${next}${close}`
    }
  )
  // Justify long legal paragraphs so they fill the template column evenly.
  out = out.replace(
    /(<div\b[^>]*style="[^"]*letter-spacing:\s*0[^"]*)("[^>]*>\s*<span\b[^>]*>\s*Sistar Mortgage will never ask)/gi,
    (_m, open: string, close: string) => {
      const withJustify = /text-align\s*:\s*justify/i.test(open)
        ? open
        : `${open};text-align:justify`
      return `${withJustify.replace(/;;+/g, ';')}${close}`
    }
  )
  out = out.replace(
    /(<div\b[^>]*style="[^"]*)("[^>]*>\s*This email transmission)/gi,
    (_m, open: string, close: string) => {
      const withJustify = /text-align\s*:\s*justify/i.test(open)
        ? open
        : `${open};text-align:justify`
      return `${withJustify.replace(/;;+/g, ';')}${close}`
    }
  )
  return syncLoEmailSignatureLayout(out)
}

/** Collapse whitespace for equality checks (editor pretty-print vs stored HTML). */
export function normalizeLoEmailSignatureHtml(html: string): string {
  return String(html ?? '')
    .replace(/>\s+</g, '><')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Indent tag structure for the admin HTML editor (keeps long attrs on one line). */
export function formatLoEmailSignatureHtml(html: string): string {
  const tab = '  '
  const collapsed = String(html ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/>\s+</g, '><')
    // Keep merge tokens on their own lines between tags.
    .replace(/>(\{\{[^}]+\}\})</g, '>\n$1\n<')
    .replace(/>(\{\{[^}]+\}\})$/g, '>\n$1')
    .replace(/^(\{\{[^}]+\}\})</g, '$1\n<')
    .trim()
  if (!collapsed) return ''

  const tokens = collapsed.split(/\n|(?=<)/).map((t) => t.trim()).filter(Boolean)
  const lines: string[] = []
  let depth = 0

  for (const token of tokens) {
    const isClosing = /^<\//.test(token)
    const isComment = /^<!--/.test(token)
    const isDoctype = /^<!/i.test(token)
    const isSelfClosing =
      /\/>$/.test(token) ||
      /^<(img|br|hr|input|meta|link|source|area|col|embed|wbr)\b/i.test(token)
    const opensAndCloses = /^<[a-zA-Z][^>]*>[\s\S]*<\/[a-zA-Z][^>]*>$/.test(token)

    if (isClosing) depth = Math.max(0, depth - 1)
    lines.push(`${tab.repeat(depth)}${token}`)
    if (
      !isClosing &&
      !isSelfClosing &&
      !isComment &&
      !isDoctype &&
      !opensAndCloses &&
      /^<[a-zA-Z]/.test(token)
    ) {
      depth += 1
    }
  }

  return `${lines.join('\n')}\n`
}

/** Built-in HTML template with {{lo.*}} tokens (Sistar mockup). */
export function getDefaultLoEmailSignatureHtmlTemplate(): string {
  const red = LO_EMAIL_SIGNATURE_BRAND_RED
  const company = escapeHtml(LO_EMAIL_SIGNATURE_COMPANY)
  const logoUrl = escapeHtml(LO_EMAIL_SIGNATURE_LOGO_URL)
  const applyUrl = escapeHtml(LO_EMAIL_SIGNATURE_APPLY_URL)
  const social = LO_EMAIL_SIGNATURE_SOCIAL

  const icons = LO_EMAIL_SIGNATURE_PUBLIC_ASSET_PATHS
  // Fluid wrapper; logo column is FIXED width (never width:100% on the text cell —
  // that crushes the logo to 0px in Gmail on narrow template columns).
  return formatLoEmailSignatureHtml([
    `<div ${EMAIL_LO_SIGNATURE_MARKER}="1" style="width:100%;max-width:100%;margin-top:28px;padding-top:8px;box-sizing:border-box;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.4;color:#333333;">`,
    // table-layout:fixed + width:100% so the LO row fills the column (auto shrink-wraps in Gmail).
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="width:100%;max-width:100%;border-collapse:collapse;table-layout:fixed;">`,
    `<tr>`,
    `<td valign="top" width="74" style="vertical-align:top;width:74px;min-width:74px;max-width:74px;padding:0 8px 0 0;border-right:2px solid ${red};">`,
    `<img src="${logoUrl}" alt="${company}" width="72" height="72" style="display:block;border:0;outline:none;width:72px;height:72px;min-width:72px;max-width:72px;" />`,
    `</td>`,
    `<td valign="top" style="vertical-align:top;padding:0 0 0 12px;">`,
    `<div style="font-size:16px;font-weight:700;color:${red};line-height:1.25;">{{lo.name}}</div>`,
    `<div style="margin-top:2px;color:#333333;line-height:1.25;">{{lo.title}}</div>`,
    `{{lo.nmlsLine}}`,
    `<div style="margin-top:18px;font-weight:700;color:${red};line-height:1.2;">${company}</div>`,
    `{{lo.phoneLine}}`,
    `<div style="margin-top:1px;line-height:1.2;">`,
    `<span style="font-weight:700;color:${red};">e:</span> `,
    `<a href="mailto:{{lo.email}}" style="color:#2563eb;text-decoration:underline;">{{lo.email}}</a>`,
    `</div>`,
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;margin-top:6px;">`,
    `<tr>`,
    socialIconCell('Facebook', social.facebook, icons.facebook),
    socialIconCell('Twitter', social.twitter, icons.twitter),
    socialIconCell('LinkedIn', social.linkedin, icons.linkedin),
    socialIconCell('Instagram', social.instagram, icons.instagram),
    `</tr>`,
    `</table>`,
    `</td>`,
    `</tr>`,
    `</table>`,
    // CTA + legal fill the template column wrapper (added at append time).
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;width:100%;margin-top:16px;">`,
    `<tr>`,
    `<td align="left" style="width:100%;">`,
    `<a href="${applyUrl}" style="${getLoEmailSignatureApplyButtonStyle(red)}">Apply Here</a>`,
    `</td>`,
    `</tr>`,
    `<tr>`,
    `<td align="left" style="width:100%;padding-top:20px;font-family:Arial,Helvetica,sans-serif;font-size:11px;line-height:1.5;color:#6b7280;">`,
    wireFraudHeadingHtml(red),
    `<div style="margin-top:8px;letter-spacing:0;font-weight:400;text-align:justify;">`,
    `<span style="color:${red};font-weight:700;">${escapeHtml(LO_EMAIL_SIGNATURE_WIRE_FRAUD_LEAD)}</span>`,
    ` ${wireFraudBodyHtml()}`,
    `</div>`,
    `<div style="margin-top:16px;font-weight:700;color:#4b5563;letter-spacing:0.02em;text-align:left;">${escapeHtml(LO_EMAIL_SIGNATURE_CONFIDENTIALITY_HEADING)}</div>`,
    `<div style="margin-top:4px;font-weight:400;color:#6b7280;text-align:justify;">${escapeHtml(LO_EMAIL_SIGNATURE_CONFIDENTIALITY_BODY)}</div>`,
    `</td>`,
    `</tr>`,
    `</table>`,
    `</div>`
  ].join(''))
}

function mergeValuesFromProfile(profile: LoEmailSignatureProfile): Record<string, string> {
  const phoneRaw = trimField(profile.phone)
  // Display as US `(512) 312-3323`; tel: href stays digits-only for dialers.
  const phoneDisplay = phoneRaw ? formatUsPhoneNumber(phoneRaw) || phoneRaw : ''
  const email = trimField(profile.email).toLowerCase()
  const nmls = trimField(profile.nmls)
  const nmlsEscaped = escapeHtml(nmls)
  const phoneEscaped = escapeHtml(phoneDisplay)
  const phoneTel = escapeHtml(phoneRaw.replace(/[^\d+]/g, ''))
  const red = LO_EMAIL_SIGNATURE_BRAND_RED
  // Always show the `p:` row (even with no number) so layout matches `e:`.
  const phoneLine = [
    `<div style="margin-top:1px;line-height:1.2;color:${red};">`,
    `<span style="font-weight:700;">p:</span>`,
    phoneDisplay
      ? ` <a href="tel:${phoneTel}" style="color:${red};text-decoration:none;">${phoneEscaped}</a>`
      : '',
    `</div>`
  ].join('')
  return {
    name: escapeHtml(trimField(profile.name) || 'Loan Officer'),
    title: escapeHtml(trimField(profile.title) || LO_EMAIL_SIGNATURE_TITLE),
    nmls: nmlsEscaped,
    nmlsLine: nmls
      ? `<div style="margin-top:2px;font-size:13px;line-height:1.4;color:#333333;">NMLS: #${nmlsEscaped}</div>`
      : '',
    phone: phoneEscaped,
    phoneLine,
    email: escapeHtml(email),
    phoneTel
  }
}

/** Insert NMLS under the title when the LO has one but the HTML omitted the token. */
export function ensureLoEmailSignatureNmlsLine(html: string, nmlsLine: string): string {
  const line = String(nmlsLine ?? '').trim()
  if (!line) return String(html ?? '')
  const out = String(html ?? '')
  if (/NMLS:\s*#/i.test(out)) return out
  // After title row (Loan Officer / {{lo.title}} already merged).
  const afterTitle = out.replace(
    /(<div\b[^>]*style="[^"]*margin-top:\s*2px[^"]*"[^>]*>\s*(?:Loan Officer|[^<]+)\s*<\/div>)/i,
    `$1${line}`
  )
  if (afterTitle !== out) return afterTitle
  return out.replace(
    /(<\/div>)(\s*<div\b[^>]*style="[^"]*font-weight:\s*700[^"]*"[^>]*>\s*Sistar Mortgage)/i,
    `$1${line}$2`
  )
}

/**
 * Insert / repair the phone row for custom templates that omit `{{lo.phoneLine}}`.
 * Always keeps a visible `p:` label (number optional).
 */
export function ensureLoEmailSignaturePhoneLine(html: string, phoneLine: string): string {
  const line = String(phoneLine ?? '').trim()
  if (!line) return String(html ?? '')
  const out = String(html ?? '')
  const hasPhoneLabel = /<span\b[^>]*>\s*p:\s*<\/span>|>\s*p:\s*</i.test(out)
  if (hasPhoneLabel) {
    // Replace hollow/empty p: row with the canonical line when the number is known.
    if (!/href="tel:[^"]*\d/i.test(line)) return out
    const hollowPhoneRow =
      /<div\b[^>]*>\s*(?:<span\b[^>]*>\s*)?p:\s*(?:<\/span>)?\s*(?:<a\b[^>]*href="tel:"[^>]*>\s*<\/a>)?\s*<\/div>/i
    if (hollowPhoneRow.test(out)) {
      return out.replace(hollowPhoneRow, line)
    }
    return out
  }
  // After company name, before email row.
  return out.replace(
    /(Sistar Mortgage\s*<\/div>)(\s*<div\b[^>]*>\s*(?:<span\b[^>]*>\s*)?e:)/i,
    `$1${line}$2`
  )
}

/**
 * Keep company above p:/e: with a center gap after name/NMLS and tight contact lines.
 * Migrates legacy nested contact tables to flat divs (Gmail-safe).
 */
export function syncLoEmailSignatureCompanySpacing(html: string): string {
  const red = LO_EMAIL_SIGNATURE_BRAND_RED
  const company = escapeHtml(LO_EMAIL_SIGNATURE_COMPANY)
  let out = String(html ?? '')

  // Legacy: colspan company table → flat div stack.
  out = out.replace(
    /<table\b[^>]*>\s*<tr>\s*<td\b[^>]*colspan\s*=\s*["']?2["']?[^>]*>\s*Sistar Mortgage\s*<\/td>\s*<\/tr>\s*<tr>\s*<td\b[^>]*>\s*p:\s*<\/td>\s*<td\b[^>]*>\s*(<a\b[^>]*href="tel:[^"]*"[^>]*>[\s\S]*?<\/a>)\s*<\/td>\s*<\/tr>\s*<tr>\s*<td\b[^>]*>\s*e:\s*<\/td>\s*<td\b[^>]*>\s*(<a\b[^>]*href="mailto:[^"]*"[^>]*>[\s\S]*?<\/a>)\s*<\/td>\s*<\/tr>\s*<\/table>/i,
    (_m, telAnchor: string, mailAnchor: string) =>
      [
        `<div style="margin-top:18px;font-weight:700;color:${red};line-height:1.2;">${company}</div>`,
        `<div style="margin-top:1px;line-height:1.2;color:${red};"><span style="font-weight:700;">p:</span> ${telAnchor}</div>`,
        `<div style="margin-top:1px;line-height:1.2;"><span style="font-weight:700;color:${red};">e:</span> ${mailAnchor}</div>`
      ].join('')
  )

  // Company div spacing (gap above contact block).
  out = out.replace(
    /(<div\b[^>]*style=")([^"]*)("[^>]*>\s*Sistar Mortgage\s*<\/div>)/gi,
    (_m, open: string, style: string, close: string) => {
      let next = style
        .replace(/margin-top\s*:\s*[^;]+;?/gi, '')
        .replace(/line-height\s*:\s*[^;]+;?/gi, '')
      next = `margin-top:18px;line-height:1.2;${next}`.replace(/;;+/g, ';')
      return `${open}${next}${close}`
    }
  )

  // Header identity table must fill the wrapper (not shrink-wrap).
  out = out.replace(
    /(<table\b[^>]*style=")([^"]*)("[^>]*>\s*<tr>\s*<td\b[^>]*>\s*<img\b[^>]*width="72")/i,
    (_m, open: string, style: string, close: string) => {
      let next = style
      if (!/width\s*:\s*100%/i.test(next)) next = `width:100%;max-width:100%;${next}`
      return `${open}${next.replace(/;;+/g, ';')}${close}`
    }
  )
  out = out.replace(
    /(<table\b)(?![^>]*\bwidth=)([^>]*style="[^"]*width:\s*100%[^"]*"[^>]*>\s*<tr>\s*<td\b[^>]*>\s*<img\b[^>]*width="72")/i,
    '$1 width="100%"$2'
  )

  // Social icons sit closer under email.
  out = out.replace(
    /(<table\b[^>]*style=")([^"]*)("[^>]*>\s*<tr>\s*<td\b[^>]*>\s*<a\b[^>]*title="Facebook")/i,
    (_m, open: string, style: string, close: string) => {
      let next = style.replace(/margin-top\s*:\s*[^;]+;?/gi, '')
      next = `margin-top:6px;${next}`.replace(/;;+/g, ';')
      return `${open}${next}${close}`
    }
  )
  return out
}

/** Fill {{lo.*}} tokens; wrap with marker div if the template omitted it. */
export function renderLoEmailSignatureHtml(
  template: string | null | undefined,
  profile: LoEmailSignatureProfile
): string {
  const source = trimField(template) || getDefaultLoEmailSignatureHtmlTemplate()
  const values = mergeValuesFromProfile(profile)
  let rendered = source.replace(
    /\{\{\s*lo\.(name|title|nmlsLine|nmls|phoneLine|phone|email|phoneTel)\s*\}\}/gi,
    (_m, key: string) => {
      const k = String(key).toLowerCase()
      if (k === 'phonetel') return values.phoneTel
      if (k === 'nmlsline') return values.nmlsLine
      if (k === 'phoneline') return values.phoneLine
      return values[k as keyof typeof values] ?? ''
    }
  )
  rendered = ensureLoEmailSignatureNmlsLine(rendered, values.nmlsLine)
  rendered = ensureLoEmailSignaturePhoneLine(rendered, values.phoneLine)
  if (!htmlHasLoEmailSignature(rendered)) {
    rendered = `<div ${EMAIL_LO_SIGNATURE_MARKER}="1">${rendered}</div>`
  }
  return syncLoEmailSignatureCompanySpacing(
    syncLoEmailSignatureCtaAndLegal(
      syncLoEmailSignatureLogoPlacement(
        syncLoEmailSignatureSocialHrefs(syncLoEmailSignatureSocialIcons(rendered))
      )
    )
  )
}

/** @deprecated Prefer renderLoEmailSignatureHtml with a tenant template. */
export function buildLoEmailSignatureHtml(profile: LoEmailSignatureProfile): string {
  return renderLoEmailSignatureHtml(null, profile)
}

/**
 * Find the closing `</table>` of the outermost campaign column.
 * Never insert *inside* that table — uploaded templates often put `email-container`
 * on a header/nav table; injecting a row there collapses nav columns in Gmail.
 */
function findOuterContentTableCloseIndex(html: string): number | null {
  const openRe =
    /<table\b[^>]*(?:email-container|margin\s*:\s*0\s+auto)[^>]*>/i
  const open = openRe.exec(html)
  if (!open || open.index == null) return null
  // Prefer a wide column when the first margin:auto hit is a tiny inner table.
  let chosen = open
  if (!/email-container/i.test(open[0])) {
    const w = widthPxFromTableTag(open[0])
    if (w == null) {
      for (const m of html.matchAll(/<table\b[^>]*margin\s*:\s*0\s+auto[^>]*>/gi)) {
        if (widthPxFromTableTag(m[0]) != null) {
          chosen = m
          break
        }
      }
    }
  }
  let depth = 1
  const re = /<\/?table\b[^>]*>/gi
  re.lastIndex = (chosen.index ?? 0) + chosen[0].length
  let tag: RegExpExecArray | null
  while ((tag = re.exec(html))) {
    if (/^<\/table/i.test(tag[0])) {
      depth -= 1
      if (depth === 0) return tag.index + tag[0].length
      continue
    }
    if (/^<table/i.test(tag[0])) depth += 1
  }
  return null
}

/**
 * Append LO signature as a sibling under the campaign column (same detected width),
 * never as a row inside template tables. Skips if the marker is already present.
 */
export function appendLoEmailSignature(
  html: string,
  profile: LoEmailSignatureProfile,
  template?: string | null
): string {
  const trimmed = String(html ?? '')
  if (!trimmed || htmlHasLoEmailSignature(trimmed)) return trimmed
  const contentWidthPx = detectEmailTemplateContentWidthPx(trimmed)
  const block = wrapLoEmailSignatureToTemplateWidth(
    renderLoEmailSignatureHtml(template, profile),
    contentWidthPx
  )

  const unsubMarker = 'data-marketing-unsubscribe-footer'
  const unsubIdx = trimmed.toLowerCase().indexOf(unsubMarker.toLowerCase())
  if (unsubIdx >= 0) {
    const openDiv = trimmed.lastIndexOf('<div', unsubIdx)
    if (openDiv >= 0) {
      return `${trimmed.slice(0, openDiv)}${block}${trimmed.slice(openDiv)}`
    }
  }

  // After the outer campaign table (keeps Havenly/header tables intact).
  const afterTable = findOuterContentTableCloseIndex(trimmed)
  if (afterTable != null) {
    return `${trimmed.slice(0, afterTable)}${block}${trimmed.slice(afterTable)}`
  }

  const bodyClose = /<\/body>/i
  if (bodyClose.test(trimmed)) {
    return trimmed.replace(bodyClose, `${block}</body>`)
  }
  return `${trimmed.trimEnd()}\n${block}`
}
