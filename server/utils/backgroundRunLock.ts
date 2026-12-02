import type { Connection } from 'mongoose'

/**
 * Lets only one app instance run a given interval's background pass. The lock document is created
 * once and then "held" until `lockedUntil`; another instance's upsert hits the existing `_id`
 * (duplicate key) and backs off. The lock is not released early: it simply runs out shortly before
 * the next interval, so N instances still do one pass per interval instead of N.
 */
export async function acquireRunLock(
  registry: Connection,
  lockId: string,
  holdMs: number
): Promise<boolean> {
  const locks = registry.collection<{ _id: string; lockedUntil: Date }>('background_locks')
  const now = new Date()
  try {
    await locks.updateOne(
      { _id: lockId, lockedUntil: { $lte: now } },
      { $set: { lockedUntil: new Date(now.getTime() + holdMs) } },
      { upsert: true }
    )
    return true
  } catch (err) {
    const code = (err as { code?: number }).code
    if (code === 11000 || String((err as Error)?.message).includes('E11000')) return false
    throw err
  }
}
