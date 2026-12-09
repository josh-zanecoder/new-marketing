/**
 * Provider content-safety rejections (OpenAI moderation, Gemini safety blocks).
 * These are prompt/reference problems the tenant can fix — not outages.
 */

export const AI_FLYER_PROVIDER_SAFETY_STATUS_CODE = 422 as const

export const AI_FLYER_PROVIDER_SAFETY_MESSAGE =
  "The AI provider's safety filter blocked this request. Rephrase the prompt or remove reference images (e.g. photos of real people) and try again." as const

/** Lower-cased fragments found in upstream error text for safety rejections. */
export const AI_FLYER_PROVIDER_SAFETY_ERROR_MARKERS: ReadonlyArray<string> = [
  'rejected by the safety system',
  'moderation_blocked',
  'content_policy_violation',
  'safety_violations',
  'blockreason=',
  'finishreason=safety',
  'finishreason=image_safety',
  'finishreason=prohibited_content',
  'finishreason=blocklist',
  'finishreason=spii'
]
