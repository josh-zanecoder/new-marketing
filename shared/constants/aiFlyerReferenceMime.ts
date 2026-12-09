/** OpenAI Images edits/generations reference image mimes. */
export const AI_FLYER_OPENAI_REFERENCE_MIMES = [
  'image/png',
  'image/jpeg',
  'image/webp'
] as const

export type AiFlyerOpenAiReferenceMime = (typeof AI_FLYER_OPENAI_REFERENCE_MIMES)[number]

export const AI_FLYER_SVG_MIME = 'image/svg+xml' as const
