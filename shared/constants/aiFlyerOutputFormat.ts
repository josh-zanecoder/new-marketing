/** File type saved after an AI flyer is generated. */
export const AI_FLYER_OUTPUT_FORMAT_IMAGE = 'image' as const
export const AI_FLYER_OUTPUT_FORMAT_PDF = 'pdf' as const

export type AiFlyerOutputFormat =
  | typeof AI_FLYER_OUTPUT_FORMAT_IMAGE
  | typeof AI_FLYER_OUTPUT_FORMAT_PDF

export const AI_FLYER_OUTPUT_FORMAT_BODY_KEY = 'outputFormat' as const

export function parseAiFlyerOutputFormat(value: unknown): AiFlyerOutputFormat {
  return value === AI_FLYER_OUTPUT_FORMAT_PDF
    ? AI_FLYER_OUTPUT_FORMAT_PDF
    : AI_FLYER_OUTPUT_FORMAT_IMAGE
}
