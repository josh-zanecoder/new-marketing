/** OpenAI Images edits: one file uses `image`; multiple use `image[]`. */
export const AI_FLYER_OPENAI_EDIT_IMAGE_FIELD = 'image' as const
export const AI_FLYER_OPENAI_EDIT_IMAGE_ARRAY_FIELD = 'image[]' as const

export const AI_FLYER_OPENAI_EDIT_IMAGES_MAX = 8 as const

/** Field name for the edits multipart body given how many images will be sent. */
export function aiFlyerOpenAiEditImageFieldName(imageCount: number): string {
  return imageCount > 1
    ? AI_FLYER_OPENAI_EDIT_IMAGE_ARRAY_FIELD
    : AI_FLYER_OPENAI_EDIT_IMAGE_FIELD
}
