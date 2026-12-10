import type { FlyerAeRevisionDoc, FlyerDoc } from '@server/types/tenant/flyer.model'
import {
  FLYER_AE_REVISION_MAX,
  FLYER_AE_REVISION_ORIGINAL
} from '~~/shared/constants/flyerAeRevision'
import type { FlyerAePlacement } from '~~/shared/types/flyerAePlacement'
import type { FlyerAeSource } from '~~/shared/types/flyerAeSource'
import { defaultFlyerAeSource, normalizeStoredFlyerAeSource } from '~~/shared/utils/flyerAeSource'

export type VersionedFlyer = Pick<
  FlyerDoc,
  'aePlacements' | 'aeSource' | 'aeRevisions' | 'aeCurrentRevision' | 'updatedAt'
>

export type FlyerAeVersion = { placements: FlyerAePlacement[]; source: FlyerAeSource }

const LEGACY_REVISION = 1

/**
 * Saved edits, oldest first. Flyers saved before version history have placements but no
 * log: those placements become version 1 so nothing is lost.
 */
export function flyerAeRevisionsOf(doc: VersionedFlyer): FlyerAeRevisionDoc[] {
  const stored = doc.aeRevisions ?? []
  if (stored.length) return stored
  const legacy = doc.aePlacements ?? []
  if (!legacy.length) return []
  return [
    {
      revision: LEGACY_REVISION,
      placements: legacy,
      source: doc.aeSource ?? null,
      savedAt: doc.updatedAt ?? null
    }
  ]
}

/** Version in use (0 = Original). */
export function currentFlyerAeRevisionOf(doc: VersionedFlyer): number {
  if (typeof doc.aeCurrentRevision === 'number') return doc.aeCurrentRevision
  if (!doc.aePlacements?.length) return FLYER_AE_REVISION_ORIGINAL
  return flyerAeRevisionsOf(doc).at(-1)?.revision ?? FLYER_AE_REVISION_ORIGINAL
}

export function findFlyerAeRevision(
  revisions: ReadonlyArray<FlyerAeRevisionDoc>,
  revision: number
): FlyerAeRevisionDoc | undefined {
  return revisions.find((entry) => entry.revision === revision)
}

/**
 * Placements + source to stamp: `undefined` = version in use, 0 = Original (no fields),
 * n = that saved version. `null` when version n no longer exists.
 */
export function flyerAeVersionFor(
  doc: VersionedFlyer,
  revision: number | undefined
): FlyerAeVersion | null {
  if (revision === undefined) {
    return { placements: doc.aePlacements ?? [], source: normalizeStoredFlyerAeSource(doc.aeSource) }
  }
  if (revision === FLYER_AE_REVISION_ORIGINAL) {
    return { placements: [], source: defaultFlyerAeSource() }
  }
  const entry = findFlyerAeRevision(flyerAeRevisionsOf(doc), revision)
  return entry
    ? { placements: entry.placements, source: normalizeStoredFlyerAeSource(entry.source) }
    : null
}

/** Adds the next version number; drops the oldest edits past the cap. */
export function appendFlyerAeRevision(
  revisions: ReadonlyArray<FlyerAeRevisionDoc>,
  entry: Omit<FlyerAeRevisionDoc, 'revision'>
): FlyerAeRevisionDoc[] {
  const revision = revisions.reduce((max, item) => Math.max(max, item.revision), 0) + 1
  return [...revisions, { ...entry, revision }].slice(-FLYER_AE_REVISION_MAX)
}
