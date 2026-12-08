import {
  AI_FLYER_CREATE_REFERENCES_MAX,
  AI_FLYER_CREATE_REFERENCES_TOO_MANY_MESSAGE,
  AI_FLYER_CREATE_REFERENCE_INVALID_MESSAGE
} from '../constants/aiFlyerCreateCopy'
import { AI_FLYER_CREATE_REFERENCE_MAX_BYTES } from '../constants/aiFlyerCreateSecurity'
import { isAllowedFlyerMime, normalizeFlyerMime } from './flyerUpload'

export type AiFlyerReferenceFileInput = {
  name: string
  type: string
  size: number
}

export type AiFlyerReferenceFilesValidation =
  | { ok: true; files: AiFlyerReferenceFileInput[] }
  | { ok: false; message: string }

/**
 * Validates ChatGPT-style reference attachments for Create with AI.
 * Reuses flyer MIME/size rules; caps count separately.
 */
export function validateAiFlyerReferenceFiles(
  files: ReadonlyArray<AiFlyerReferenceFileInput>,
  options?: { maxFiles?: number; existingCount?: number; maxBytes?: number }
): AiFlyerReferenceFilesValidation {
  const maxFiles = options?.maxFiles ?? AI_FLYER_CREATE_REFERENCES_MAX
  const maxBytes = options?.maxBytes ?? AI_FLYER_CREATE_REFERENCE_MAX_BYTES
  const existingCount = options?.existingCount ?? 0
  if (existingCount + files.length > maxFiles) {
    return { ok: false, message: AI_FLYER_CREATE_REFERENCES_TOO_MANY_MESSAGE }
  }

  const accepted: AiFlyerReferenceFileInput[] = []
  for (const file of files) {
    const mime = normalizeFlyerMime(file.type)
    if (!isAllowedFlyerMime(mime) || file.size <= 0 || file.size > maxBytes) {
      return { ok: false, message: AI_FLYER_CREATE_REFERENCE_INVALID_MESSAGE }
    }
    accepted.push({
      name: String(file.name || 'reference').trim() || 'reference',
      type: mime,
      size: file.size
    })
  }
  return { ok: true, files: accepted }
}
