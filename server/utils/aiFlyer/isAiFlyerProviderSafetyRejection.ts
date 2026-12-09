import { AI_FLYER_PROVIDER_SAFETY_ERROR_MARKERS } from '~~/shared/constants/aiFlyerProviderSafety'

/** True when the provider refused the request on content-safety grounds. */
export function isAiFlyerProviderSafetyRejection(error: unknown): boolean {
  const text = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase()
  return AI_FLYER_PROVIDER_SAFETY_ERROR_MARKERS.some((marker) => text.includes(marker))
}
