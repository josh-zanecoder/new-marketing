import { AI_FLYER_OPENAI_REFERENCE_MIMES } from '../constants/aiFlyerReferenceMime'
import { normalizeFlyerMime } from './flyerUpload'

const LIBRARY_REFERENCE_MIMES = new Set<string>(AI_FLYER_OPENAI_REFERENCE_MIMES)

/** Library flyers usable as AI references: PNG / JPEG / WebP (accepted by every provider). */
export function isAiFlyerLibraryReferenceMime(mime: unknown): boolean {
  return LIBRARY_REFERENCE_MIMES.has(normalizeFlyerMime(typeof mime === 'string' ? mime : ''))
}
