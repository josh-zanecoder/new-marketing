import { AI_FLYER_BRAND_LOGO_URL_MAX_LENGTH } from '../constants/aiFlyerBrandGuidelines'

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase()
  if (!host) return true
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (host === '0.0.0.0' || host === '::' || host === '::1') return true
  if (host.endsWith('.local') || host.endsWith('.internal')) return true

  // Literal IPv4 private / loopback / link-local
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
  if (ipv4) {
    const parts = ipv4.slice(1).map((p) => Number(p))
    if (parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true
    const [a, b] = parts
    if (a === 10) return true
    if (a === 127) return true
    if (a === 0) return true
    if (a === 169 && b === 254) return true
    if (a === 172 && b >= 16 && b <= 31) return true
    if (a === 192 && b === 168) return true
  }

  // Literal IPv6 loopback / ULA / link-local (simplified)
  if (host.includes(':')) {
    if (host === '::1') return true
    if (host.startsWith('fc') || host.startsWith('fd') || host.startsWith('fe80')) return true
  }

  return false
}

/**
 * Public https image URLs only (no credentials, no localhost/private hosts).
 * Used for admin brand logo links; server still fetches at generate time.
 */
export function isAllowedAiFlyerBrandLogoHttpUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > AI_FLYER_BRAND_LOGO_URL_MAX_LENGTH) return false

  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return false
  }

  if (parsed.protocol !== 'https:') return false
  if (parsed.username || parsed.password) return false
  if (isBlockedHostname(parsed.hostname)) return false
  return true
}
