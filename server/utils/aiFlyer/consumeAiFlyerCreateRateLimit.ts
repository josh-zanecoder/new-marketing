import {
  AI_FLYER_CREATE_RATE_LIMIT_MAX,
  AI_FLYER_CREATE_RATE_LIMIT_WINDOW_MS
} from '~~/shared/constants/aiFlyerCreateSecurity'

type Bucket = { count: number; windowStartMs: number }

const buckets = new Map<string, Bucket>()

/**
 * Soft in-process rate limit per tenant dbName for AI flyer generate.
 * Not a substitute for CDN/proxy limits across instances.
 */
export function consumeAiFlyerCreateRateLimit(
  dbName: string,
  nowMs: number = Date.now()
): { allowed: boolean; retryAfterSec: number } {
  const key = String(dbName ?? '').trim()
  if (!key) {
    return { allowed: false, retryAfterSec: AI_FLYER_CREATE_RATE_LIMIT_WINDOW_MS / 1000 }
  }

  const existing = buckets.get(key)
  if (!existing || nowMs - existing.windowStartMs >= AI_FLYER_CREATE_RATE_LIMIT_WINDOW_MS) {
    buckets.set(key, { count: 1, windowStartMs: nowMs })
    return { allowed: true, retryAfterSec: 0 }
  }

  if (existing.count >= AI_FLYER_CREATE_RATE_LIMIT_MAX) {
    const retryAfterSec = Math.max(
      1,
      Math.ceil((existing.windowStartMs + AI_FLYER_CREATE_RATE_LIMIT_WINDOW_MS - nowMs) / 1000)
    )
    return { allowed: false, retryAfterSec }
  }

  existing.count += 1
  return { allowed: true, retryAfterSec: 0 }
}

/** Test-only: clear buckets between cases. */
export function resetAiFlyerCreateRateLimitForTests(): void {
  buckets.clear()
}
