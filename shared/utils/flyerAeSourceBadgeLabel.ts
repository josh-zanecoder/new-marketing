import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL
} from '../constants/flyerAePrintSource'
import { FLYER_AE_PRINT_SOURCE_LABELS } from '../constants/flyerAePrintCopy'
import { FLYER_AE_FIELD_NAME } from '../constants/flyerAePlacement'
import type { FlyerAePlacement } from '../types/flyerAePlacement'
import type { FlyerAeSource } from '../types/flyerAeSource'
import { flyerHasAeInfo } from './flyerAePrintNeeds'

type FlyerAeSourceBadgeRow = {
  contentType?: string
  aePlacements?: ReadonlyArray<FlyerAePlacement>
  aeSource?: FlyerAeSource | null
}

/**
 * Gallery-card badge text: the "Whose info goes on this flyer?" option saved with the version
 * in use. A picked AE / typed name is appended when there is one. `null` when the version in
 * use carries no AE fields (nothing to attribute).
 */
export function flyerAeSourceBadgeLabel(row: FlyerAeSourceBadgeRow): string | null {
  if (!flyerHasAeInfo(row)) return null
  const source = row.aeSource
  if (!source) return null

  const label = FLYER_AE_PRINT_SOURCE_LABELS[source.source]
  if (!label) return null
  if (source.source !== FLYER_AE_PRINT_SOURCE_AE && source.source !== FLYER_AE_PRINT_SOURCE_MANUAL) {
    return label
  }

  const name = source.values?.[FLYER_AE_FIELD_NAME]?.trim()
  return name ? `${label}: ${name}` : label
}
