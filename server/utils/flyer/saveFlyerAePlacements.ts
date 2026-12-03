import { createError } from 'h3'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { getFlyerAePageCount } from '@server/utils/flyer/getFlyerAePageCount'
import { loadActiveFlyerBinary } from '@server/utils/flyer/loadActiveFlyerBinary'
import { FlyerPdfStampError } from '@server/utils/flyer/stampFlyerAeOnPdf'
import {
  buildFlyerAeSaveUpdate,
  type FlyerAeRevisionAuthor
} from '@server/utils/flyer/buildFlyerAeVersionUpdate'
import { serializeFlyerAeVersionState } from '@server/utils/flyer/serializeFlyerAeVersionState'
import { FLYER_AE_IMAGE_TYPES_LABEL } from '~~/shared/constants/flyerAeImagePage'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeVersionState } from '~~/shared/types/flyerAeRevision'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'
import {
  FlyerAePlacementError,
  normalizeFlyerAePlacements
} from '~~/shared/utils/normalizeFlyerAePlacements'
import { isFlyerAeEditableMime } from '~~/shared/utils/flyerUpload'

const BAD_REQUEST = 400
const UNPROCESSABLE = 422

export const FLYER_AE_NOT_EDITABLE_MESSAGE =
  `AE info can only be added to PDF or ${FLYER_AE_IMAGE_TYPES_LABEL} flyers.` as const
export const FLYER_AE_PAGE_OUT_OF_RANGE_MESSAGE =
  'A field is placed on a page that does not exist in this flyer.' as const

/**
 * Validate AE placements for a PDF / PNG / JPEG flyer and save them as a new edited version
 * (the stored file — the Original — is never touched; placements are stamped on a print copy).
 */
export async function saveFlyerAePlacements(
  Flyer: FlyerModel,
  rawId: string | undefined,
  rawPlacements: unknown,
  source: FlyerAeSource,
  author: FlyerAeRevisionAuthor
): Promise<FlyerAeVersionState> {
  let placements: FlyerAePlacement[]
  try {
    placements = normalizeFlyerAePlacements(rawPlacements)
  } catch (error) {
    if (error instanceof FlyerAePlacementError) {
      throw createError({ statusCode: BAD_REQUEST, message: error.message })
    }
    throw error
  }

  const { flyer, buffer, contentType } = await loadActiveFlyerBinary(Flyer, rawId)
  if (!isFlyerAeEditableMime(contentType)) {
    throw createError({ statusCode: BAD_REQUEST, message: FLYER_AE_NOT_EDITABLE_MESSAGE })
  }

  if (placements.length > 0) {
    let pageCount: number
    try {
      pageCount = await getFlyerAePageCount(buffer, contentType)
    } catch (error) {
      if (error instanceof FlyerPdfStampError) {
        throw createError({ statusCode: UNPROCESSABLE, message: error.message })
      }
      throw error
    }
    if (placements.some((placement) => placement.page >= pageCount)) {
      throw createError({ statusCode: BAD_REQUEST, message: FLYER_AE_PAGE_OUT_OF_RANGE_MESSAGE })
    }
  }

  const update = buildFlyerAeSaveUpdate(flyer, placements, source, author)
  await Flyer.updateOne({ _id: flyer._id }, { $set: update })
  return serializeFlyerAeVersionState(update)
}
