import { createError } from 'h3'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { FLYER_AE_REVISION_NOT_FOUND_MESSAGE } from '~~/shared/constants/flyerAeRevision'
import type { FlyerAeVersionDetail } from '~~/shared/types/flyerAeRevision'
import { currentFlyerAeRevisionOf, flyerAeVersionFor } from './flyerAeRevisionHistory'
import { loadActiveFlyerDoc } from './loadActiveFlyerDoc'
import { serializeFlyerAePlacements } from './serializeFlyerAeVersionState'

const NOT_FOUND = 404

/**
 * Layout + whose info of one saved version (0 = Original, empty; omitted = in use), so the
 * AE editor can start from it. Nothing is changed.
 */
export async function loadFlyerAeVersion(
  Flyer: FlyerModel,
  rawId: string | undefined,
  revision: number | undefined
): Promise<FlyerAeVersionDetail> {
  const flyer = await loadActiveFlyerDoc(Flyer, rawId)
  const version = flyerAeVersionFor(flyer, revision)
  if (!version) {
    throw createError({ statusCode: NOT_FOUND, message: FLYER_AE_REVISION_NOT_FOUND_MESSAGE })
  }
  return {
    revision: revision ?? currentFlyerAeRevisionOf(flyer),
    aePlacements: serializeFlyerAePlacements(version.placements),
    aeSource: version.source
  }
}
