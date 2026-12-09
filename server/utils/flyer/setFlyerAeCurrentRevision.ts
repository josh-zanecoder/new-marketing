import { createError } from 'h3'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import {
  FLYER_AE_REVISION_INVALID_MESSAGE,
  FLYER_AE_REVISION_NOT_FOUND_MESSAGE
} from '~~/shared/constants/flyerAeRevision'
import type { FlyerAeVersionState } from '~~/shared/types/flyerAeRevision'
import { buildFlyerAeUseRevisionUpdate } from './buildFlyerAeVersionUpdate'
import { loadActiveFlyerDoc } from './loadActiveFlyerDoc'
import { parseFlyerAeRevisionParam } from './parseFlyerAeRevisionParam'
import { serializeFlyerAeVersionState } from './serializeFlyerAeVersionState'

const BAD_REQUEST = 400
const NOT_FOUND = 404

/** Put a saved version (or the Original, 0) in use for Print / View. History is kept. */
export async function setFlyerAeCurrentRevision(
  Flyer: FlyerModel,
  rawId: string | undefined,
  rawRevision: unknown
): Promise<FlyerAeVersionState> {
  const revision = parseFlyerAeRevisionParam(rawRevision)
  if (revision === undefined) {
    throw createError({ statusCode: BAD_REQUEST, message: FLYER_AE_REVISION_INVALID_MESSAGE })
  }
  const flyer = await loadActiveFlyerDoc(Flyer, rawId)

  const update = buildFlyerAeUseRevisionUpdate(flyer, revision)
  if (!update) {
    throw createError({ statusCode: NOT_FOUND, message: FLYER_AE_REVISION_NOT_FOUND_MESSAGE })
  }

  await Flyer.updateOne({ _id: flyer._id }, { $set: update })
  return serializeFlyerAeVersionState(update)
}
