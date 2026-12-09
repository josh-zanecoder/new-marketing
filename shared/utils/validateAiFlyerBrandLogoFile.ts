import {
  AI_FLYER_BRAND_LOGO_INVALID_MESSAGE,
  AI_FLYER_BRAND_LOGO_MAX_BYTES,
  AI_FLYER_BRAND_LOGO_TOO_LARGE_MESSAGE
} from '../constants/aiFlyerBrandGuidelines'
import { isFlyerImageMime, normalizeFlyerMime } from './flyerUpload'

export type ValidateAiFlyerBrandLogoFileResult =
  | { ok: true; mime: string }
  | { ok: false; message: string }

/** Client/admin gate before reading a brand logo file as a data URL. */
export function validateAiFlyerBrandLogoFile(input: {
  name: string
  type: string
  size: number
}): ValidateAiFlyerBrandLogoFileResult {
  const mime = normalizeFlyerMime(input.type || '')
  if (!mime || !isFlyerImageMime(mime)) {
    return { ok: false, message: AI_FLYER_BRAND_LOGO_INVALID_MESSAGE }
  }
  if (!Number.isFinite(input.size) || input.size <= 0 || input.size > AI_FLYER_BRAND_LOGO_MAX_BYTES) {
    return { ok: false, message: AI_FLYER_BRAND_LOGO_TOO_LARGE_MESSAGE }
  }
  return { ok: true, mime }
}
