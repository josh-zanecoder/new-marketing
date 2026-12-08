import { afterEach, describe, expect, it } from 'vitest'
import {
  AI_FLYER_CREATE_RATE_LIMIT_MAX,
  AI_FLYER_CREATE_RATE_LIMIT_WINDOW_MS
} from '~~/shared/constants/aiFlyerCreateSecurity'
import {
  consumeAiFlyerCreateRateLimit,
  resetAiFlyerCreateRateLimitForTests
} from '../consumeAiFlyerCreateRateLimit'

describe('consumeAiFlyerCreateRateLimit', () => {
  afterEach(() => {
    resetAiFlyerCreateRateLimitForTests()
  })

  it('allows up to the max then blocks until the window resets', () => {
    const start = 1_700_000_000_000
    for (let i = 0; i < AI_FLYER_CREATE_RATE_LIMIT_MAX; i++) {
      expect(consumeAiFlyerCreateRateLimit('tenant-a', start).allowed).toBe(true)
    }
    expect(consumeAiFlyerCreateRateLimit('tenant-a', start + 1000).allowed).toBe(false)
    expect(
      consumeAiFlyerCreateRateLimit(
        'tenant-a',
        start + AI_FLYER_CREATE_RATE_LIMIT_WINDOW_MS
      ).allowed
    ).toBe(true)
  })

  it('isolates tenants', () => {
    const start = 1_700_000_000_000
    for (let i = 0; i < AI_FLYER_CREATE_RATE_LIMIT_MAX; i++) {
      consumeAiFlyerCreateRateLimit('tenant-a', start)
    }
    expect(consumeAiFlyerCreateRateLimit('tenant-b', start).allowed).toBe(true)
  })
})
