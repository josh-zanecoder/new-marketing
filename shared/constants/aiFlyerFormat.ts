/**
 * Product-standard AI flyer canvas (portrait social / marketing).
 * Ratio is exactly 4:5 (1080÷1350).
 */
export const AI_FLYER_STANDARD_WIDTH_PX = 1080
export const AI_FLYER_STANDARD_HEIGHT_PX = 1350
export const AI_FLYER_STANDARD_SIZE_LABEL = '1080x1350' as const
export const AI_FLYER_STANDARD_ASPECT_RATIO = '4:5' as const

/**
 * OpenAI Images API requires both edges divisible by 16.
 * 1080×1350 is not valid — use nearest exact 4:5 size.
 */
export const AI_FLYER_OPENAI_API_SIZE = '1088x1360' as const

export const AI_FLYER_STANDARD_FORMAT_PROMPT_LINE =
  `The standard format is ${AI_FLYER_STANDARD_SIZE_LABEL} px, a portrait ${AI_FLYER_STANDARD_ASPECT_RATIO} marketing flyer. Compose for that canvas; do not use landscape or square layouts.`
