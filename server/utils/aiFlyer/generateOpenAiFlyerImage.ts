import { defaultAiFlyerModelForProvider } from '~~/shared/constants/aiFlyerGenerateModels'
import {
  AI_FLYER_OPENAI_DEFAULT_BASE_URL,
  aiFlyerOpenAiImagesUrl
} from '~~/shared/constants/aiFlyerOpenAiBaseUrl'
import { AI_FLYER_OPENAI_API_SIZE } from '~~/shared/constants/aiFlyerFormat'
import type {
  AiFlyerGeneratedImage,
  AiFlyerReferenceImage
} from './aiFlyerGenerateTypes'
import { appendOpenAiFlyerEditImages } from './appendOpenAiFlyerEditImages'
import { normalizeAiFlyerOpenAiReferenceImages } from './normalizeAiFlyerOpenAiReferenceImages'

type OpenAiImagesResponse = {
  data?: Array<{ b64_json?: string; url?: string }>
  error?: { message?: string }
}

async function readOpenAiImageBase64(res: Response): Promise<string> {
  const json = (await res.json()) as OpenAiImagesResponse
  if (!res.ok) {
    const message = json?.error?.message || `OpenAI images HTTP ${res.status}`
    throw new Error(message)
  }
  const b64 = json.data?.[0]?.b64_json
  if (!b64) {
    throw new Error('OpenAI image response missing b64_json')
  }
  return b64
}

/**
 * OpenAI GPT Image: generations (prompt only) or edits (with reference images).
 */
export async function generateOpenAiFlyerImage(input: {
  apiKey: string
  prompt: string
  referenceImages: AiFlyerReferenceImage[]
  model?: string
  /** e.g. `https://us.api.openai.com/v1` for US data-residency projects. */
  openAiBaseUrl?: string
}): Promise<AiFlyerGeneratedImage> {
  const model = input.model?.trim() || defaultAiFlyerModelForProvider('openai')
  const baseUrl = input.openAiBaseUrl || AI_FLYER_OPENAI_DEFAULT_BASE_URL
  const images = normalizeAiFlyerOpenAiReferenceImages(input.referenceImages)

  if (images.length > 0) {
    const form = new FormData()
    form.append('model', model)
    form.append('prompt', input.prompt)
    form.append('n', '1')
    form.append('size', AI_FLYER_OPENAI_API_SIZE)
    form.append('quality', 'high')
    appendOpenAiFlyerEditImages(form, images)

    const res = await fetch(aiFlyerOpenAiImagesUrl(baseUrl, 'edits'), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${input.apiKey}`
      },
      body: form
    })
    const base64 = await readOpenAiImageBase64(res)
    return {
      mime: 'image/png',
      base64,
      provider: 'openai',
      model
    }
  }

  const res = await fetch(aiFlyerOpenAiImagesUrl(baseUrl, 'generations'), {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${input.apiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model,
      prompt: input.prompt,
      n: 1,
      size: AI_FLYER_OPENAI_API_SIZE,
      quality: 'high'
    })
  })
  const base64 = await readOpenAiImageBase64(res)
  return {
    mime: 'image/png',
    base64,
    provider: 'openai',
    model
  }
}
