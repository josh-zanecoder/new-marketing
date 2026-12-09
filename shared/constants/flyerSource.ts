/** How a Marketing Flyer was created. */
export const FLYER_SOURCE_UPLOAD = 'upload' as const
export const FLYER_SOURCE_AI = 'ai' as const

export const FLYER_SOURCES = [FLYER_SOURCE_UPLOAD, FLYER_SOURCE_AI] as const

export type FlyerSource = (typeof FLYER_SOURCES)[number]

export function parseFlyerSource(raw: unknown): FlyerSource {
  return raw === FLYER_SOURCE_AI ? FLYER_SOURCE_AI : FLYER_SOURCE_UPLOAD
}
