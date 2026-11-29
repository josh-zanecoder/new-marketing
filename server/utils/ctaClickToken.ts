import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto'
import { getMarketingPublicBaseUrl } from './marketingPublicBaseUrl'

const TOKEN_TTL_MS = 365 * 24 * 60 * 60 * 1000
const KEY_LABEL = 'new-marketing:cta-click:v1'

export type CtaClickTokenPayload = {
  /** Tenant database name (also sent in the clear so the right key can be found). */
  db: string
  /** Campaign id. */
  c: string
  /** Button id (c1, c2 …). */
  l: string
  /** Recipient email. Encrypted inside the token, never readable in a link or log. */
  e: string
  /** Operator the campaign was sent for, so tracking scoped to that person still sees the click. */
  u?: string
  exp: number
}

/** Key used only for click tokens, derived from the tenant key so it cannot be reused for other tokens. */
function deriveKey(secret: string): Buffer {
  return createHmac('sha256', secret).update(KEY_LABEL).digest()
}

/**
 * Token layout: `<db>.<iv>.<encrypted payload + auth tag>`, each part base64url.
 * The database name is bound in as authenticated data, so a token cannot be moved to another tenant.
 */
export function signCtaClickToken(
  payload: Omit<CtaClickTokenPayload, 'exp'>,
  secret: string,
  nowMs = Date.now()
): string {
  const db = Buffer.from(payload.db, 'utf8').toString('base64url')
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', deriveKey(secret), iv)
  cipher.setAAD(Buffer.from(db))
  const { db: _db, ...rest } = payload
  const body = Buffer.concat([
    cipher.update(JSON.stringify({ ...rest, exp: nowMs + TOKEN_TTL_MS }), 'utf8'),
    cipher.final(),
    cipher.getAuthTag()
  ])
  return `${db}.${iv.toString('base64url')}.${body.toString('base64url')}`
}

/** The tenant database a token claims to belong to. Not trusted until `verifyCtaClickToken` passes. */
export function peekCtaClickTokenDb(token: string): string {
  const first = token.trim().split('.')[0] ?? ''
  try {
    return Buffer.from(first, 'base64url').toString('utf8').trim()
  } catch {
    return ''
  }
}

export function verifyCtaClickToken(token: string, secret: string, nowMs = Date.now()): CtaClickTokenPayload | null {
  const parts = token.trim().split('.')
  if (parts.length !== 3) return null
  const [dbPart, ivPart, bodyPart] = parts as [string, string, string]
  try {
    const iv = Buffer.from(ivPart, 'base64url')
    const body = Buffer.from(bodyPart, 'base64url')
    if (iv.length !== 12 || body.length <= 16) return null
    const decipher = createDecipheriv('aes-256-gcm', deriveKey(secret), iv)
    decipher.setAAD(Buffer.from(dbPart))
    decipher.setAuthTag(body.subarray(body.length - 16))
    const plain = Buffer.concat([decipher.update(body.subarray(0, body.length - 16)), decipher.final()])
    const rest = JSON.parse(plain.toString('utf8')) as Omit<CtaClickTokenPayload, 'db'>
    const db = Buffer.from(dbPart, 'base64url').toString('utf8')
    if (!db || !rest?.c || !rest?.l) return null
    if (typeof rest.exp !== 'number' || rest.exp < nowMs) return null
    return { ...rest, db }
  } catch {
    return null
  }
}

let warnedNoBaseUrl = false

/**
 * Builds the per-recipient address a button points at. It records the click, then forwards to the real page.
 * Returns '' when there is no public Marketing address or signing key, so the original link stays as is.
 */
export function ctaClickUrlBuilder(params: {
  dbName: string
  campaignId: string
  email: string
  operatorEmail?: string
  secret?: string
}): (linkId: string) => string {
  const base = getMarketingPublicBaseUrl()
  const { dbName, campaignId, secret } = params
  const email = params.email.trim().toLowerCase()
  if (!base && !warnedNoBaseUrl) {
    warnedNoBaseUrl = true
    console.warn(
      '[CtaClick] MARKETING_PUBLIC_BASE_URL is not set, so campaign buttons are sent as plain links and clicks cannot be tracked per button'
    )
  }
  if (!base || !secret || !dbName || !campaignId || !email) return () => ''
  const operator = params.operatorEmail?.trim().toLowerCase() || undefined
  return (linkId) => {
    const token = signCtaClickToken({ db: dbName, c: campaignId, l: linkId, e: email, u: operator }, secret)
    return `${base}/api/v1/cta-click?token=${encodeURIComponent(token)}`
  }
}
