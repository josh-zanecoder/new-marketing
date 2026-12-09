import { AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE } from '~~/shared/constants/aiFlyerCreateSecurity'
import {
  AI_FLYER_PROVIDER_SAFETY_MESSAGE,
  AI_FLYER_PROVIDER_SAFETY_STATUS_CODE
} from '~~/shared/constants/aiFlyerProviderSafety'
import { isAiFlyerProviderSafetyRejection } from './isAiFlyerProviderSafetyRejection'

const AI_FLYER_PROVIDER_FAILED_STATUS_CODE = 502

/**
 * Client-facing message for provider failures — never forward raw upstream text
 * (may include URLs, request ids, or accidental key fragments).
 */
export function sanitizeAiFlyerProviderErrorForClient(error: unknown): string {
  return isAiFlyerProviderSafetyRejection(error)
    ? AI_FLYER_PROVIDER_SAFETY_MESSAGE
    : AI_FLYER_CREATE_PROVIDER_FAILED_MESSAGE
}

/** 422 for safety rejections (tenant can fix the prompt), 502 for upstream failures. */
export function aiFlyerProviderErrorStatusCode(error: unknown): number {
  return isAiFlyerProviderSafetyRejection(error)
    ? AI_FLYER_PROVIDER_SAFETY_STATUS_CODE
    : AI_FLYER_PROVIDER_FAILED_STATUS_CODE
}

/** Safe technical message for server logs (truncated, no secrets assumed). */
export function aiFlyerProviderErrorLogMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message.slice(0, 500)
  }
  return String(error).slice(0, 500)
}
