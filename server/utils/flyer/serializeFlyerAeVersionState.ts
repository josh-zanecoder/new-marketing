import type { FlyerAeRevisionDoc } from '@server/types/tenant/flyer.model'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeRevisionSummary, FlyerAeVersionState } from '~~/shared/types/flyerAeRevision'
import { normalizeFlyerAeFont } from '~~/shared/utils/flyerAeFontFace'
import { describeFlyerAeSource, normalizeStoredFlyerAeSource } from '~~/shared/utils/flyerAeSource'
import {
  currentFlyerAeRevisionOf,
  flyerAeRevisionsOf,
  type VersionedFlyer
} from './flyerAeRevisionHistory'

export function serializeFlyerAePlacements(
  placements: ReadonlyArray<FlyerAePlacement> | undefined
): FlyerAePlacement[] {
  return (placements ?? []).map((p) => ({
    field: p.field,
    page: p.page,
    x: p.x,
    y: p.y,
    width: p.width,
    fontSize: p.fontSize,
    color: p.color,
    align: p.align,
    bold: p.bold,
    font: normalizeFlyerAeFont(p.font)
  }))
}

function summarizeRevision(entry: FlyerAeRevisionDoc): FlyerAeRevisionSummary {
  return {
    revision: entry.revision,
    savedAt: entry.savedAt?.toISOString?.() ?? null,
    savedBy: entry.savedByName?.trim() || entry.savedByEmail?.trim() || '',
    fieldCount: entry.placements?.length ?? 0,
    aeFor: describeFlyerAeSource(normalizeStoredFlyerAeSource(entry.source))
  }
}

/** Version fields for the API (history newest first, without per-version placements). */
export function serializeFlyerAeVersionState(doc: VersionedFlyer): FlyerAeVersionState {
  return {
    aePlacements: serializeFlyerAePlacements(doc.aePlacements),
    aeSource: normalizeStoredFlyerAeSource(doc.aeSource),
    aeCurrentRevision: currentFlyerAeRevisionOf(doc),
    aeRevisions: flyerAeRevisionsOf(doc).map(summarizeRevision).reverse()
  }
}
