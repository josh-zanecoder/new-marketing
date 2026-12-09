import { FLYER_AE_REVISION_ORIGINAL } from '../constants/flyerAeRevision'
import type { FlyerAePlacement } from '../types/flyerAePlacement'
import { isFlyerAeEditableMime } from './flyerUpload'

type FlyerAeRow = { contentType?: string; aePlacements?: ReadonlyArray<FlyerAePlacement> }

/** PDF / PNG / JPEG whose version in use has AE fields (so View / Print show a stamped copy). */
export function flyerHasAeInfo(row: FlyerAeRow): boolean {
  return isFlyerAeEditableMime(row.contentType || '') && Boolean(row.aePlacements?.length)
}

/**
 * Print the server-stamped copy: the version in use (no `revision`) has fields, or a saved
 * edited version was picked. The Original (0) prints the upload as-is.
 */
export function flyerPrintsWithAeInfo(row: FlyerAeRow, revision?: number): boolean {
  if (revision === undefined) return flyerHasAeInfo(row)
  return isFlyerAeEditableMime(row.contentType || '') && revision > FLYER_AE_REVISION_ORIGINAL
}
