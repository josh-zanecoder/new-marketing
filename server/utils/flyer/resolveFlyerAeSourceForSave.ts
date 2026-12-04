import { createError } from 'h3'
import { FLYER_AE_PRINT_AE_NOT_FOUND } from '~~/shared/constants/flyerAePrintCopy'
import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL
} from '~~/shared/constants/flyerAePrintSource'
import type { FlyerAePrintRequest } from '~~/shared/types/flyerAePrint'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'
import { emptyFlyerAeValues, flyerAeValuesFromDirectoryEntry } from '~~/shared/utils/flyerAePrintSelection'
import { defaultFlyerAeSource } from '~~/shared/utils/flyerAeSource'
import { findFlyerAeDirectoryEntry } from './queryFlyerAeDirectory'

const NOT_FOUND = 404

/**
 * Source to store on a new version. A picked AE is looked up server-side in the saver's CRM
 * handoff list (never trusted from the client) and their values are captured;
 * typed values are kept as given; "whoever prints it" stores no values.
 */
export function resolveFlyerAeSourceForSave(input: {
  auth: unknown
  request: FlyerAePrintRequest
}): FlyerAeSource {
  const { auth, request } = input
  if (request.source === FLYER_AE_PRINT_SOURCE_MANUAL) {
    return { source: FLYER_AE_PRINT_SOURCE_MANUAL, aeEmail: '', values: request.values }
  }
  if (request.source === FLYER_AE_PRINT_SOURCE_AE) {
    const entry = findFlyerAeDirectoryEntry(auth, request.aeEmail)
    if (!entry) throw createError({ statusCode: NOT_FOUND, message: FLYER_AE_PRINT_AE_NOT_FOUND })
    return {
      source: FLYER_AE_PRINT_SOURCE_AE,
      aeEmail: entry.email,
      values: { ...emptyFlyerAeValues(), ...flyerAeValuesFromDirectoryEntry(entry) }
    }
  }
  return defaultFlyerAeSource()
}
