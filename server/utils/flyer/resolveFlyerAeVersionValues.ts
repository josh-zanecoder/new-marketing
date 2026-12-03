import { FLYER_AE_PRINT_SOURCE_SELF } from '~~/shared/constants/flyerAePrintSource'
import type { FlyerAeValues } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'
import { resolveFlyerAeValuesFromAuth } from './resolveFlyerAeValues'

/** Values to stamp for a version: the printer's own info, or the values saved on it. */
export function resolveFlyerAeVersionValues(source: FlyerAeSource, auth: unknown): FlyerAeValues {
  return source.source === FLYER_AE_PRINT_SOURCE_SELF
    ? resolveFlyerAeValuesFromAuth(auth)
    : source.values
}
