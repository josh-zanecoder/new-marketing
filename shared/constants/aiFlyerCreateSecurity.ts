/**
 * Server-side limits for tenant AI flyer create (DoS / cost abuse).
 * Auth is still required — these bound authenticated misuse.
 */

/** Max decoded bytes per reference attachment on AI create. */
export const AI_FLYER_CREATE_REFERENCE_MAX_BYTES = 4 * 1024 * 1024

/**
 * Max Content-Length for POST /flyers/ai-create
 * (~5 × 4MB base64 ≈ 27MB + JSON overhead).
 */
export const AI_FLYER_CREATE_MAX_BODY_BYTES = 28 * 1024 * 1024

/** Max length for a reference `fileName` before it enters the prompt. */
export const AI_FLYER_CREATE_REFERENCE_FILE_NAME_MAX = 120

/** Soft per-tenant generate rate limit (in-process; CDN/proxy still recommended). */
export const AI_FLYER_CREATE_RATE_LIMIT_MAX = 10

export const AI_FLYER_CREATE_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000

export const AI_FLYER_CREATE_RATE_LIMIT_MESSAGE =
  'Too many AI flyer generations. Please wait a few minutes and try again.'

export const AI_FLYER_CREATE_BODY_TOO_LARGE_MESSAGE =
  'Request is too large. Use fewer or smaller reference files (max 4MB each).'

export const AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE =
  'AI flyer generation failed. Please try again or contact support.'

/** Max plaintext length accepted when storing a provider API key (admin). */
export const AI_FLYER_API_KEY_PLAINTEXT_MAX_LENGTH = 512
