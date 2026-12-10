import { createError } from 'h3'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { AI_FLYER_CREATE_REFERENCES_MAX } from '~~/shared/constants/aiFlyerCreateCopy'
import { AI_FLYER_LIBRARY_REFERENCE_BODY_KEY } from '~~/shared/constants/aiFlyerLibraryReference'
import {
  parseAiFlyerUploadReferences,
  type AiFlyerParsedReferences
} from './parseAiFlyerUploadReferences'
import {
  parseAiFlyerLibraryReferenceIds,
  resolveAiFlyerLibraryReferences
} from './resolveAiFlyerLibraryReferences'

/**
 * AI create / revise body → reference images: uploaded files + picked library flyers,
 * capped together at `AI_FLYER_CREATE_REFERENCES_MAX`.
 */
export async function resolveAiFlyerRequestReferences(input: {
  body: Record<string, unknown>
  Flyer: FlyerModel
  auth: unknown
}): Promise<AiFlyerParsedReferences> {
  const uploadCount = Array.isArray(input.body.references) ? input.body.references.length : 0
  const libraryIds = parseAiFlyerLibraryReferenceIds(input.body[AI_FLYER_LIBRARY_REFERENCE_BODY_KEY])
  if (uploadCount + libraryIds.length > AI_FLYER_CREATE_REFERENCES_MAX) {
    throw createError({
      statusCode: 400,
      message: `At most ${AI_FLYER_CREATE_REFERENCES_MAX} reference files are allowed`
    })
  }

  const uploads = parseAiFlyerUploadReferences(input.body.references)
  const library = await resolveAiFlyerLibraryReferences({
    Flyer: input.Flyer,
    ids: libraryIds,
    auth: input.auth
  })
  return {
    images: [...library.images, ...uploads.images],
    fileNames: [...library.fileNames, ...uploads.fileNames]
  }
}
