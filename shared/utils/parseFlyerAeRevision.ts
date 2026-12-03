import { FLYER_AE_REVISION_INVALID_MESSAGE } from '../constants/flyerAeRevision'

export class FlyerAeRevisionError extends Error {}

/**
 * Version number from a query string / JSON body. Missing → `undefined` (the current version);
 * anything other than a whole number ≥ 0 is rejected.
 */
export function parseFlyerAeRevision(value: unknown): number | undefined {
  if (value === undefined || value === null || value === '') return undefined
  const revision = typeof value === 'string' ? Number(value.trim()) : value
  if (typeof revision !== 'number' || !Number.isInteger(revision) || revision < 0) {
    throw new FlyerAeRevisionError(FLYER_AE_REVISION_INVALID_MESSAGE)
  }
  return revision
}
