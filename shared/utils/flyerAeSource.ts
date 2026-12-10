import { FLYER_AE_FIELD_NAME, FLYER_AE_FIELDS } from '../constants/flyerAePlacement'
import {
  FLYER_AE_PRINT_SOURCE_AE,
  FLYER_AE_PRINT_SOURCE_MANUAL,
  FLYER_AE_PRINT_SOURCE_SELF,
  FLYER_AE_PRINT_SOURCES,
  type FlyerAePrintSource
} from '../constants/flyerAePrintSource'
import { FLYER_AE_PRINT_SOURCE_LABELS } from '../constants/flyerAePrintCopy'
import type { FlyerAeValues } from '../types/flyerAePlacement'
import type { FlyerAeSource } from '../types/flyerAeSource'
import { emptyFlyerAeValues } from './flyerAePrintSelection'

const SOURCE_SET = new Set<string>(FLYER_AE_PRINT_SOURCES)

/** Versions saved before the source was chosen in the editor: whoever prints it. */
export function defaultFlyerAeSource(): FlyerAeSource {
  return { source: FLYER_AE_PRINT_SOURCE_SELF, aeEmail: '', values: emptyFlyerAeValues() }
}

function toValues(raw: unknown): FlyerAeValues {
  const record = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return Object.fromEntries(
    FLYER_AE_FIELDS.map((field) => [field, typeof record[field] === 'string' ? record[field] : ''])
  ) as FlyerAeValues
}

/** Stored / legacy source → full shape (missing or unknown = whoever prints it). */
export function normalizeStoredFlyerAeSource(raw: unknown): FlyerAeSource {
  if (!raw || typeof raw !== 'object') return defaultFlyerAeSource()
  const record = raw as Record<string, unknown>
  if (typeof record.source !== 'string' || !SOURCE_SET.has(record.source)) {
    return defaultFlyerAeSource()
  }
  const source = record.source as FlyerAePrintSource
  if (source === FLYER_AE_PRINT_SOURCE_SELF) return defaultFlyerAeSource()
  return {
    source,
    aeEmail: source === FLYER_AE_PRINT_SOURCE_AE && typeof record.aeEmail === 'string' ? record.aeEmail : '',
    values: toValues(record.values)
  }
}

export function flyerAeSourceEqual(a: FlyerAeSource, b: FlyerAeSource): boolean {
  return (
    a.source === b.source &&
    a.aeEmail === b.aeEmail &&
    FLYER_AE_FIELDS.every((field) => a.values[field] === b.values[field])
  )
}

/** Short "for whom" text for Version history rows. */
export function describeFlyerAeSource(source: FlyerAeSource): string {
  if (source.source === FLYER_AE_PRINT_SOURCE_SELF) {
    return FLYER_AE_PRINT_SOURCE_LABELS[FLYER_AE_PRINT_SOURCE_SELF]
  }
  const name = source.values[FLYER_AE_FIELD_NAME].trim()
  if (source.source === FLYER_AE_PRINT_SOURCE_AE) return name || source.aeEmail
  return name || FLYER_AE_PRINT_SOURCE_LABELS[FLYER_AE_PRINT_SOURCE_MANUAL]
}
