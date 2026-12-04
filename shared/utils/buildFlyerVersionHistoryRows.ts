import {
  FLYER_VERSION_FIELD_COUNT_PLURAL,
  FLYER_VERSION_FIELD_COUNT_SINGULAR,
  FLYER_VERSION_FOR_PREFIX,
  FLYER_VERSION_ORIGINAL_DESCRIPTION,
  FLYER_VERSION_SAVED_BY_PREFIX,
  FLYER_VERSION_UNKNOWN_AUTHOR
} from '../constants/flyerVersionHistoryCopy'
import { FLYER_AE_REVISION_ORIGINAL } from '../constants/flyerAeRevision'
import type { FlyerAeRevisionSummary } from '../types/flyerAeRevision'
import { flyerAeVersionLabel } from './flyerAeVersionLabel'

export type FlyerVersionHistoryRow = {
  revision: number
  label: string
  isOriginal: boolean
  isCurrent: boolean
  /** One line under the label: who / when / how many fields (or the Original note). */
  detail: string
}

const DATE_FORMAT: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }

export function formatFlyerVersionDate(iso: string | null, locale?: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString(locale, DATE_FORMAT)
}

function editedDetail(entry: FlyerAeRevisionSummary, locale?: string): string {
  const fields = `${entry.fieldCount} ${
    entry.fieldCount === 1 ? FLYER_VERSION_FIELD_COUNT_SINGULAR : FLYER_VERSION_FIELD_COUNT_PLURAL
  }`
  return [
    entry.aeFor ? `${FLYER_VERSION_FOR_PREFIX} ${entry.aeFor}` : '',
    `${FLYER_VERSION_SAVED_BY_PREFIX} ${entry.savedBy || FLYER_VERSION_UNKNOWN_AUTHOR}`,
    formatFlyerVersionDate(entry.savedAt, locale),
    fields
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Edited versions newest first, then the Original (always listed, never removed). */
export function buildFlyerVersionHistoryRows(
  flyer: { aeRevisions?: ReadonlyArray<FlyerAeRevisionSummary>; aeCurrentRevision?: number },
  locale?: string
): FlyerVersionHistoryRow[] {
  const current = flyer.aeCurrentRevision ?? FLYER_AE_REVISION_ORIGINAL
  const edited = (flyer.aeRevisions ?? []).map((entry) => ({
    revision: entry.revision,
    label: flyerAeVersionLabel(entry.revision),
    isOriginal: false,
    isCurrent: entry.revision === current,
    detail: editedDetail(entry, locale)
  }))
  return [
    ...edited,
    {
      revision: FLYER_AE_REVISION_ORIGINAL,
      label: flyerAeVersionLabel(FLYER_AE_REVISION_ORIGINAL),
      isOriginal: true,
      isCurrent: current === FLYER_AE_REVISION_ORIGINAL,
      detail: FLYER_VERSION_ORIGINAL_DESCRIPTION
    }
  ]
}
