import { describe, expect, it } from 'vitest'
import { ASYNC_DATA_SETTLED_STATUSES } from '../../app/constants/asyncDataStatus'

describe('ASYNC_DATA_SETTLED_STATUSES', () => {
  it('treats only finished requests as settled', () => {
    expect([...ASYNC_DATA_SETTLED_STATUSES].sort()).toEqual(['error', 'success'])
    expect(ASYNC_DATA_SETTLED_STATUSES.has('idle')).toBe(false)
    expect(ASYNC_DATA_SETTLED_STATUSES.has('pending')).toBe(false)
  })
})
