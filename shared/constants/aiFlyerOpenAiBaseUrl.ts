/**
 * OpenAI API base URL for AI flyers (superadmin-set per tenant). Projects created with data
 * residency (e.g. "US [Storage & Processing]") only accept requests on their regional host,
 * so a key from such a project needs `https://us.api.openai.com/v1`.
 */

export const AI_FLYER_OPENAI_DEFAULT_BASE_URL = 'https://api.openai.com/v1' as const

/** The stored API key is sent to this host, so only HTTPS OpenAI hosts are accepted. */
export const AI_FLYER_OPENAI_ALLOWED_HOST_SUFFIX = 'openai.com' as const

export const AI_FLYER_OPENAI_BASE_URL_MAX_LENGTH = 200 as const

export const AI_FLYER_OPENAI_BASE_URL_INVALID_MESSAGE =
  'API base URL must be an https:// URL on openai.com (e.g. https://us.api.openai.com/v1).' as const

export const AI_FLYER_OPENAI_BASE_URL_HINT =
  'Pick the region of the OpenAI project this key belongs to (data-residency keys only work on their regional host), or type the URL.' as const

/** Trimmed, no trailing slash. */
function trimBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '')
}

/** Normalized base URL, or null when it is not an allowed HTTPS OpenAI URL. */
export function normalizeAiFlyerOpenAiBaseUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const value = trimBaseUrl(raw)
  if (!value || value.length > AI_FLYER_OPENAI_BASE_URL_MAX_LENGTH) return null
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase()
  const allowedHost =
    host === AI_FLYER_OPENAI_ALLOWED_HOST_SUFFIX ||
    host.endsWith(`.${AI_FLYER_OPENAI_ALLOWED_HOST_SUFFIX}`)
  if (url.protocol !== 'https:' || !allowedHost || url.username || url.password) return null
  if (url.search || url.hash) return null
  return trimBaseUrl(`${url.origin}${url.pathname}`)
}

/** Stored value → base URL; missing / invalid → the global default. */
export function parseAiFlyerOpenAiBaseUrl(raw: unknown): string {
  return normalizeAiFlyerOpenAiBaseUrl(raw) ?? AI_FLYER_OPENAI_DEFAULT_BASE_URL
}

/** `{base}/images/generations` | `{base}/images/edits`. */
export function aiFlyerOpenAiImagesUrl(baseUrl: string, endpoint: 'generations' | 'edits'): string {
  return `${parseAiFlyerOpenAiBaseUrl(baseUrl)}/images/${endpoint}`
}
