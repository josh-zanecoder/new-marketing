import {
  AI_FLYER_OPENAI_EDIT_IMAGES_MAX,
  aiFlyerOpenAiEditImageFieldName
} from '~~/shared/constants/aiFlyerOpenAiEditImages'
import type { AiFlyerReferenceImage } from './aiFlyerGenerateTypes'

function extensionForMime(mime: string): string {
  if (mime.includes('png')) return 'png'
  if (mime.includes('webp')) return 'webp'
  return 'jpg'
}

/**
 * Append reference images to an OpenAI Images edits FormData.
 * Multiple images must use `image[]` (not repeated `image`).
 */
export function appendOpenAiFlyerEditImages(
  form: FormData,
  images: ReadonlyArray<AiFlyerReferenceImage>
): void {
  const batch = images.slice(0, AI_FLYER_OPENAI_EDIT_IMAGES_MAX)
  if (!batch.length) return
  const fieldName = aiFlyerOpenAiEditImageFieldName(batch.length)
  for (const image of batch) {
    const bytes = Buffer.from(image.base64, 'base64')
    const ext = extensionForMime(image.mime)
    form.append(
      fieldName,
      new Blob([bytes], { type: image.mime }),
      image.fileName || `reference.${ext}`
    )
  }
}
