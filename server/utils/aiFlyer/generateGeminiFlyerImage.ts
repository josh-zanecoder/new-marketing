import {
  defaultAiFlyerModelForProvider,
  geminiGenerateContentUrl
} from '~~/shared/constants/aiFlyerGenerateModels'
import { AI_FLYER_STANDARD_ASPECT_RATIO } from '~~/shared/constants/aiFlyerFormat'
import type {
  AiFlyerGeneratedImage,
  AiFlyerReferenceImage
} from './aiFlyerGenerateTypes'

type GeminiPart = {
  text?: string
  inlineData?: { mimeType?: string; data?: string }
}

type GeminiResponse = {
  candidates?: Array<{ content?: { parts?: GeminiPart[] }; finishReason?: string }>
  promptFeedback?: { blockReason?: string }
  error?: { message?: string }
}

/** "blockReason=SAFETY" / "finishReason=IMAGE_SAFETY" so safety blocks are classifiable. */
function geminiNoImageReason(json: GeminiResponse): string {
  const blockReason = json.promptFeedback?.blockReason
  if (blockReason) return ` (blockReason=${blockReason})`
  const finishReason = json.candidates?.[0]?.finishReason
  return finishReason ? ` (finishReason=${finishReason})` : ''
}

/**
 * Gemini native image generation (generateContent + IMAGE modality).
 */
export async function generateGeminiFlyerImage(input: {
  apiKey: string
  prompt: string
  referenceImages: AiFlyerReferenceImage[]
  model?: string
}): Promise<AiFlyerGeneratedImage> {
  const model = input.model?.trim() || defaultAiFlyerModelForProvider('gemini')
  const parts: Array<Record<string, unknown>> = []
  for (const image of input.referenceImages.filter((r) => r.mime.startsWith('image/'))) {
    parts.push({
      inlineData: {
        mimeType: image.mime,
        data: image.base64
      }
    })
  }
  parts.push({ text: input.prompt })

  const url = `${geminiGenerateContentUrl(model)}?key=${encodeURIComponent(input.apiKey)}`
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE'],
        imageConfig: {
          aspectRatio: AI_FLYER_STANDARD_ASPECT_RATIO
        }
      }
    })
  })

  const json = (await res.json()) as GeminiResponse
  if (!res.ok) {
    const message = json?.error?.message || `Gemini HTTP ${res.status}`
    throw new Error(message)
  }

  const responseParts = json.candidates?.[0]?.content?.parts ?? []
  for (const part of responseParts) {
    const data = part.inlineData?.data
    if (!data) continue
    const mimeRaw = String(part.inlineData?.mimeType || 'image/png').toLowerCase()
    const mime =
      mimeRaw.includes('jpeg') || mimeRaw.includes('jpg')
        ? 'image/jpeg'
        : mimeRaw.includes('webp')
          ? 'image/webp'
          : 'image/png'
    return {
      mime,
      base64: data,
      provider: 'gemini',
      model
    }
  }

  throw new Error(`Gemini response did not include an image${geminiNoImageReason(json)}`)
}
