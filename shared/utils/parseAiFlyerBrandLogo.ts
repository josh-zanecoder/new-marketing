import {
  AI_FLYER_BRAND_LOGO_FILE_NAME_MAX_LENGTH,
  AI_FLYER_BRAND_LOGO_MAX_BYTES
} from '../constants/aiFlyerBrandGuidelines'
import {
  flyerDataUrlByteLength,
  isFlyerImageMime,
  normalizeFlyerMime
} from './flyerUpload'
import { isAllowedAiFlyerBrandLogoHttpUrl } from './isAllowedAiFlyerBrandLogoHttpUrl'

export type AiFlyerBrandLogo = {
  fileName: string
  mime: string
  /** Uploaded image as data URL when present. */
  dataUrl?: string
  /** Public https image URL; fetched server-side on generate. */
  url?: string
}

export function sanitizeAiFlyerBrandLogoFileName(raw: unknown): string {
  const name = String(raw ?? '')
    .trim()
    .replace(/[/\\]/g, '_')
    .slice(0, AI_FLYER_BRAND_LOGO_FILE_NAME_MAX_LENGTH)
  return name || 'brand-logo.png'
}

function fileNameFromLogoUrl(url: string): string {
  try {
    const path = new URL(url).pathname
    const base = path.split('/').filter(Boolean).pop() || ''
    const cleaned = sanitizeAiFlyerBrandLogoFileName(decodeURIComponent(base))
    if (cleaned.includes('.')) return cleaned
  } catch {
    // fall through
  }
  return 'brand-logo.png'
}

function mimeFromFileName(fileName: string): string {
  const lower = fileName.toLowerCase()
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg'
  if (lower.endsWith('.gif')) return 'image/gif'
  if (lower.endsWith('.webp')) return 'image/webp'
  return 'image/png'
}

function parseDataUrlLogo(obj: Record<string, unknown>): AiFlyerBrandLogo | null {
  const dataUrl = typeof obj.dataUrl === 'string' ? obj.dataUrl.trim() : ''
  const match = /^data:([^;,]+);base64,(.+)$/s.exec(dataUrl)
  if (!match) return null

  const mime = normalizeFlyerMime(match[1] || '')
  const base64 = (match[2] || '').replace(/\s/g, '')
  if (!mime || !base64 || !isFlyerImageMime(mime)) return null

  const byteLength = flyerDataUrlByteLength(base64)
  if (byteLength <= 0 || byteLength > AI_FLYER_BRAND_LOGO_MAX_BYTES) return null

  return {
    dataUrl: `data:${mime};base64,${base64}`,
    fileName: sanitizeAiFlyerBrandLogoFileName(obj.fileName),
    mime
  }
}

function parseUrlLogo(obj: Record<string, unknown>): AiFlyerBrandLogo | null {
  const url = typeof obj.url === 'string' ? obj.url.trim() : ''
  if (!isAllowedAiFlyerBrandLogoHttpUrl(url)) return null
  const fileName =
    typeof obj.fileName === 'string' && obj.fileName.trim()
      ? sanitizeAiFlyerBrandLogoFileName(obj.fileName)
      : fileNameFromLogoUrl(url)
  const mimeRaw =
    typeof obj.mime === 'string' ? normalizeFlyerMime(obj.mime) : mimeFromFileName(fileName)
  const mime = mimeRaw && isFlyerImageMime(mimeRaw) ? mimeRaw : mimeFromFileName(fileName)
  return { url, fileName, mime }
}

/**
 * Parse a stored brand logo. Accepts uploaded data URL or public https URL.
 * Invalid / oversized → null.
 */
export function parseAiFlyerBrandLogo(raw: unknown): AiFlyerBrandLogo | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const fromData = parseDataUrlLogo(obj)
  if (fromData) return fromData
  return parseUrlLogo(obj)
}

/** Preview src for admin UI (data URL or remote link). */
export function aiFlyerBrandLogoPreviewSrc(logo: AiFlyerBrandLogo | null | undefined): string {
  if (!logo) return ''
  if (logo.dataUrl?.trim()) return logo.dataUrl.trim()
  if (logo.url?.trim()) return logo.url.trim()
  return ''
}
