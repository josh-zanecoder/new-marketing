import type { FlyerAeRevisionDoc } from '@server/types/tenant/flyer.model'
import { FLYER_AE_REVISION_ORIGINAL } from '~~/shared/constants/flyerAeRevision'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'
import { flyerAePlacementsEqual } from '~~/shared/utils/flyerAePlacementsEqual'
import {
  defaultFlyerAeSource,
  flyerAeSourceEqual,
  normalizeStoredFlyerAeSource
} from '~~/shared/utils/flyerAeSource'
import {
  appendFlyerAeRevision,
  findFlyerAeRevision,
  flyerAeRevisionsOf,
  type VersionedFlyer
} from './flyerAeRevisionHistory'

/** `$set` for the version fields (history is always written so legacy v1 gets persisted). */
export type FlyerAeVersionUpdate = {
  aePlacements: FlyerAePlacement[]
  aeSource: FlyerAeSource
  aeCurrentRevision: number
  aeRevisions: FlyerAeRevisionDoc[]
}

export type FlyerAeRevisionAuthor = { savedByName: string; savedByEmail: string }

function originalUpdate(revisions: FlyerAeRevisionDoc[]): FlyerAeVersionUpdate {
  return {
    aePlacements: [],
    aeSource: defaultFlyerAeSource(),
    aeCurrentRevision: FLYER_AE_REVISION_ORIGINAL,
    aeRevisions: revisions
  }
}

/**
 * Saving AE info adds a new edited version (layout + whose info) and puts it in use.
 * Saving exactly what an existing version holds adds nothing (that version is put in use);
 * saving no fields switches back to the Original.
 */
export function buildFlyerAeSaveUpdate(
  doc: VersionedFlyer,
  placements: FlyerAePlacement[],
  source: FlyerAeSource,
  author: FlyerAeRevisionAuthor,
  now: Date = new Date()
): FlyerAeVersionUpdate {
  const revisions = flyerAeRevisionsOf(doc)
  if (!placements.length) return originalUpdate(revisions)

  const existing = revisions.find(
    (entry) =>
      flyerAePlacementsEqual(entry.placements, placements) &&
      flyerAeSourceEqual(normalizeStoredFlyerAeSource(entry.source), source)
  )
  if (existing) {
    // Same layout + whose info as a saved version (e.g. edited from an older one, nothing
    // changed): put that one in use instead of adding a duplicate.
    return {
      aePlacements: existing.placements,
      aeSource: source,
      aeCurrentRevision: existing.revision,
      aeRevisions: revisions
    }
  }

  const next = appendFlyerAeRevision(revisions, { placements, source, savedAt: now, ...author })
  return {
    aePlacements: placements,
    aeSource: source,
    aeCurrentRevision: next.at(-1)!.revision,
    aeRevisions: next
  }
}

/** Put an existing version (or the Original) in use. `null` = that version does not exist. */
export function buildFlyerAeUseRevisionUpdate(
  doc: VersionedFlyer,
  revision: number
): FlyerAeVersionUpdate | null {
  const revisions = flyerAeRevisionsOf(doc)
  if (revision === FLYER_AE_REVISION_ORIGINAL) return originalUpdate(revisions)
  const entry = findFlyerAeRevision(revisions, revision)
  if (!entry) return null
  return {
    aePlacements: entry.placements,
    aeSource: normalizeStoredFlyerAeSource(entry.source),
    aeCurrentRevision: revision,
    aeRevisions: revisions
  }
}
