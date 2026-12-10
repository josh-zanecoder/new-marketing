import { createError } from 'h3'
import {
  AI_FLYER_OPENAI_BASE_URL_INVALID_MESSAGE,
  AI_FLYER_OPENAI_DEFAULT_BASE_URL,
  normalizeAiFlyerOpenAiBaseUrl
} from '~~/shared/constants/aiFlyerOpenAiBaseUrl'

const BAD_REQUEST = 400

/**
 * Registry update for `aiFlyerOpenAiBaseUrl`: blank / null / the global default clears the
 * field (falls back to the default); anything else must be an https OpenAI URL (400 otherwise).
 */
export function aiFlyerOpenAiBaseUrlUpdate(raw: unknown): { set: string } | { unset: true } {
  if (raw === null || raw === undefined || (typeof raw === 'string' && !raw.trim())) {
    return { unset: true }
  }
  const normalized = normalizeAiFlyerOpenAiBaseUrl(raw)
  if (!normalized) {
    throw createError({ statusCode: BAD_REQUEST, message: AI_FLYER_OPENAI_BASE_URL_INVALID_MESSAGE })
  }
  return normalized === AI_FLYER_OPENAI_DEFAULT_BASE_URL ? { unset: true } : { set: normalized }
}
