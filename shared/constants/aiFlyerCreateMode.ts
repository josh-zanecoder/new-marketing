/** Create with AI modal mode. */
export const AI_FLYER_CREATE_MODE_CREATE = 'create' as const
export const AI_FLYER_CREATE_MODE_REVISE = 'revise' as const

export const AI_FLYER_CREATE_MODES = [
  AI_FLYER_CREATE_MODE_CREATE,
  AI_FLYER_CREATE_MODE_REVISE
] as const

export type AiFlyerCreateMode = (typeof AI_FLYER_CREATE_MODES)[number]
