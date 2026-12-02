import { describe, expect, it, vi } from 'vitest'
import type { Connection } from 'mongoose'
import { acquireRunLock } from '../backgroundRunLock'

function registryWith(updateOne: (...args: unknown[]) => Promise<unknown>) {
  const collection = vi.fn(() => ({ updateOne }))
  return { registry: { collection } as unknown as Connection, collection, updateOne }
}

describe('acquireRunLock', () => {
  it('takes the lock when it is free or expired', async () => {
    const updateOne = vi.fn(async () => ({}))
    const { registry, collection } = registryWith(updateOne)
    expect(await acquireRunLock(registry, 'job', 60_000)).toBe(true)
    expect(collection).toHaveBeenCalledWith('background_locks')
    const [filter, update, opts] = updateOne.mock.calls[0] as unknown as [
      { _id: string; lockedUntil: { $lte: Date } },
      { $set: { lockedUntil: Date } },
      { upsert: boolean }
    ]
    expect(filter._id).toBe('job')
    expect(opts.upsert).toBe(true)
    expect(update.$set.lockedUntil.getTime() - filter.lockedUntil.$lte.getTime()).toBe(60_000)
  })

  it('backs off when another instance holds it (duplicate key)', async () => {
    const { registry } = registryWith(async () => {
      throw Object.assign(new Error('E11000 duplicate key'), { code: 11000 })
    })
    expect(await acquireRunLock(registry, 'job', 60_000)).toBe(false)
  })

  it('does not hide other database errors', async () => {
    const { registry } = registryWith(async () => {
      throw new Error('connection lost')
    })
    await expect(acquireRunLock(registry, 'job', 60_000)).rejects.toThrow('connection lost')
  })
})
