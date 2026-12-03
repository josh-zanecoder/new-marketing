import { FLYER_AE_REVISION_ORIGINAL } from '../constants/flyerAeRevision'
import {
  FLYER_VERSION_EDITED_PREFIX,
  FLYER_VERSION_ORIGINAL_LABEL
} from '../constants/flyerVersionHistoryCopy'

/** "Original" for the untouched upload, "Edited v3" for saved AE edits. */
export function flyerAeVersionLabel(revision: number | null | undefined): string {
  if (!revision || revision === FLYER_AE_REVISION_ORIGINAL) return FLYER_VERSION_ORIGINAL_LABEL
  return `${FLYER_VERSION_EDITED_PREFIX}${revision}`
}

export function isFlyerAeOriginalRevision(revision: number | null | undefined): boolean {
  return !revision || revision === FLYER_AE_REVISION_ORIGINAL
}
