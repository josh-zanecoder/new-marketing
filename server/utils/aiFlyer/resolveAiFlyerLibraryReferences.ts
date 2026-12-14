import { createError } from 'h3'
import mongoose from 'mongoose'
import { downloadCustomMarketingObjectBuffer } from '@server/services/customMarketingImageUpload.service'
import type { FlyerDoc, FlyerModel } from '@server/types/tenant/flyer.model'
import { flyerLibraryExcludePendingFilter } from '@server/utils/flyer/flyerApproval'
import {
  AI_FLYER_LIBRARY_REFERENCE_INVALID_MESSAGE,
  AI_FLYER_LIBRARY_REFERENCE_NOT_FOUND_MESSAGE,
  AI_FLYER_LIBRARY_REFERENCE_NOT_IMAGE_MESSAGE
} from '~~/shared/constants/aiFlyerLibraryReference'
import { ACTIVE_FLYER_FILTER } from '~~/shared/utils/flyerActive'
import { isFlyerImageMime, normalizeFlyerMime } from '~~/shared/utils/flyerUpload'
import { isAiFlyerLibraryReferenceMime } from '~~/shared/utils/isAiFlyerLibraryReferenceMime'
import { buildAiFlyerReferenceFromBuffer } from './buildAiFlyerReferenceFromBuffer'
import type { AiFlyerParsedReferences } from './parseAiFlyerUploadReferences'
import { sanitizeAiFlyerReferenceFileName } from './sanitizeAiFlyerReferenceFileName'

/** Unique valid ObjectId strings; any malformed entry → 400. */
export function parseAiFlyerLibraryReferenceIds(raw: unknown): string[] {
  if (raw == null) return []
  if (!Array.isArray(raw)) {
    throw createError({ statusCode: 400, message: AI_FLYER_LIBRARY_REFERENCE_INVALID_MESSAGE })
  }
  const ids = new Set<string>()
  for (const item of raw) {
    const id = typeof item === 'string' ? item.trim() : ''
    if (!id || !mongoose.isValidObjectId(id)) {
      throw createError({ statusCode: 400, message: AI_FLYER_LIBRARY_REFERENCE_INVALID_MESSAGE })
    }
    ids.add(id)
  }
  return [...ids]
}

/**
 * Load picked library flyers from the **current tenant** DB (same visibility as the
 * library list). Images are passed to the provider; PDFs remain named
 * references, matching files attached directly in the create form.
 */
export async function resolveAiFlyerLibraryReferences(input: {
  Flyer: FlyerModel
  ids: ReadonlyArray<string>
  auth: unknown
}): Promise<AiFlyerParsedReferences> {
  if (!input.ids.length) return { images: [], fileNames: [] }

  const docs = await input.Flyer.find({
    _id: { $in: input.ids },
    ...ACTIVE_FLYER_FILTER,
    ...(flyerLibraryExcludePendingFilter(input.auth) ?? {})
  }).lean<FlyerDoc[]>()
  if (docs.length !== input.ids.length) {
    throw createError({ statusCode: 404, message: AI_FLYER_LIBRARY_REFERENCE_NOT_FOUND_MESSAGE })
  }

  const byId = new Map(docs.map((doc) => [String(doc._id), doc]))
  const images: AiFlyerParsedReferences['images'] = []
  const fileNames: string[] = []
  for (const id of input.ids) {
    const doc = byId.get(id)
    const mime = normalizeFlyerMime(typeof doc?.contentType === 'string' ? doc.contentType : '')
    const objectPath = typeof doc?.objectPath === 'string' ? doc.objectPath.trim() : ''
    if (!doc || !objectPath) {
      throw createError({ statusCode: 404, message: AI_FLYER_LIBRARY_REFERENCE_NOT_FOUND_MESSAGE })
    }
    if (!isAiFlyerLibraryReferenceMime(mime)) {
      throw createError({ statusCode: 400, message: AI_FLYER_LIBRARY_REFERENCE_NOT_IMAGE_MESSAGE })
    }
    const fileName = sanitizeAiFlyerReferenceFileName(doc.name || doc.fileName)
    fileNames.push(fileName)
    if (isFlyerImageMime(mime)) {
      const downloaded = await downloadCustomMarketingObjectBuffer(objectPath)
      images.push(buildAiFlyerReferenceFromBuffer({ buffer: downloaded.buffer, mime, fileName }))
    }
  }
  return { images, fileNames }
}
