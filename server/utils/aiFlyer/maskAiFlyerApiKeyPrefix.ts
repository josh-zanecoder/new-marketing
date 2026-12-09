import { AI_FLYER_API_KEY_PLAINTEXT_MAX_LENGTH } from '~~/shared/constants/aiFlyerCreateSecurity'

/** Mask an AI provider API key for admin display (never return the full secret). */
export function maskAiFlyerApiKeyPrefix(raw: string): string | null {
  const key = raw.trim()
  if (!key) return null
  if (key.length < 8) return '••••'
  return `${key.slice(0, 4)}…${key.slice(-4)}`
}

/**
 * Normalize admin input: empty → null (clear key).
 * Throws when the plaintext exceeds the allowed length (abuse / dump prevention).
 */
export function normalizeAiFlyerApiKeyInput(
  raw: string | null | undefined
): string | null {
  if (raw === null || raw === undefined) return null
  const trimmed = String(raw).trim()
  if (!trimmed) return null
  if (trimmed.length > AI_FLYER_API_KEY_PLAINTEXT_MAX_LENGTH) {
    throw new Error(
      `API key must be at most ${AI_FLYER_API_KEY_PLAINTEXT_MAX_LENGTH} characters`
    )
  }
  return trimmed
}
