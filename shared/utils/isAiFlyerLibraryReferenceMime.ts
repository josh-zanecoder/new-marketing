import { isAllowedFlyerMime, normalizeFlyerMime } from './flyerUpload'

/**
 * Library flyers usable as AI references. Keep this in step with the file
 * formats accepted by the reference upload dropzone, so a flyer can always be
 * re-used from the tenant's own library.
 */
export function isAiFlyerLibraryReferenceMime(mime: unknown): boolean {
  return isAllowedFlyerMime(normalizeFlyerMime(typeof mime === 'string' ? mime : ''))
}
