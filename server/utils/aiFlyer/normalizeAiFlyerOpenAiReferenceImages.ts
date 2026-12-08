import {
  AI_FLYER_OPENAI_REFERENCE_MIMES,
  type AiFlyerOpenAiReferenceMime
} from '~~/shared/constants/aiFlyerReferenceMime'
import { normalizeFlyerMime } from '~~/shared/utils/flyerUpload'
import type { AiFlyerReferenceImage } from './aiFlyerGenerateTypes'
import {
  isAiFlyerSvgReference,
  rasterizeAiFlyerSvgReference
} from './rasterizeAiFlyerSvgReference'

const OPENAI_OK = new Set<string>(AI_FLYER_OPENAI_REFERENCE_MIMES)

/**
 * OpenAI Images only accepts png/jpeg/webp.
 * SVG brand logos (common CDN links) are rasterized to PNG; other mimes are skipped.
 */
export function normalizeAiFlyerOpenAiReferenceImages(
  images: ReadonlyArray<AiFlyerReferenceImage>
): AiFlyerReferenceImage[] {
  const out: AiFlyerReferenceImage[] = []
  for (const image of images) {
    const mime = normalizeFlyerMime(image.mime) as AiFlyerOpenAiReferenceMime | string
    if (OPENAI_OK.has(mime)) {
      out.push({ ...image, mime })
      continue
    }
    if (isAiFlyerSvgReference(image)) {
      try {
        out.push(rasterizeAiFlyerSvgReference(image))
      } catch (error) {
        console.error('[aiFlyerGenerate] SVG reference rasterize failed', {
          fileName: image.fileName,
          error: error instanceof Error ? error.message : String(error)
        })
      }
      continue
    }
    console.warn('[aiFlyerGenerate] skipping unsupported OpenAI reference mime', {
      mime,
      fileName: image.fileName
    })
  }
  return out
}
