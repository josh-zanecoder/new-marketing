import { AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE } from '~~/shared/constants/aiFlyerCreateSecurity'

/**
 * Client-facing message for provider failures — never forward raw upstream text
 * (may include URLs, request ids, or accidental key fragments).
 */
export function sanitizeAiFlyerProviderErrorForClient(_error: unknown): string {
  return AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE
}

/** Safe technical message for server logs (truncated, no secrets assumed). */
export function aiFlyerProviderErrorLogMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message.slice(0, 500)
  }
  return String(error).slice(0, 500)
}
