import { AI_FLYER_CREATE_REFERENCE_MAX_BYTES } from '~~/shared/constants/aiFlyerCreateSecurity'
import {
  flyerDataUrlByteLength,
  isAllowedFlyerMime,
  isFlyerImageMime,
  normalizeFlyerMime
} from '~~/shared/utils/flyerUpload'

export type ParsedAiFlyerReferenceDataUrl = {
  mime: string
  base64: string
  isImage: boolean
  byteLength: number
}

/**
 * Parse a reference data URL for AI create. Rejects disallowed MIME and oversized payloads.
 */
export function parseAiFlyerReferenceDataUrl(
  dataUrl: string
): ParsedAiFlyerReferenceDataUrl | null {
  const raw = String(dataUrl ?? '').trim()
  const match = /^data:([^;,]+);base64,(.+)$/s.exec(raw)
  if (!match) return null
  const mime = normalizeFlyerMime(match[1] || '')
  const base64 = (match[2] || '').replace(/\s/g, '')
  if (!mime || !base64 || !isAllowedFlyerMime(mime)) return null

  const byteLength = flyerDataUrlByteLength(base64)
  if (byteLength <= 0 || byteLength > AI_FLYER_CREATE_REFERENCE_MAX_BYTES) {
    return null
  }

  return {
    mime,
    base64,
    isImage: isFlyerImageMime(mime),
    byteLength
  }
}
