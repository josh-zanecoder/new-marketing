import type { AiFlyerProvider } from '~~/shared/constants/aiFlyerProvider'
import {
  AI_FLYER_PROVIDER_ANTHROPIC,
  AI_FLYER_PROVIDER_GEMINI,
  AI_FLYER_PROVIDER_OPENAI
} from '~~/shared/constants/aiFlyerProvider'
import type {
  AiFlyerGeneratedImage,
  AiFlyerReferenceImage
} from './aiFlyerGenerateTypes'
import { generateAnthropicFlyerImage } from './generateAnthropicFlyerImage'
import { generateGeminiFlyerImage } from './generateGeminiFlyerImage'
import { generateOpenAiFlyerImage } from './generateOpenAiFlyerImage'

export async function generateAiFlyerImage(input: {
  provider: AiFlyerProvider
  apiKey: string
  prompt: string
  referenceImages: AiFlyerReferenceImage[]
  model?: string
  /** OpenAI only; default `https://api.openai.com/v1`. */
  openAiBaseUrl?: string
}): Promise<AiFlyerGeneratedImage> {
  switch (input.provider) {
    case AI_FLYER_PROVIDER_OPENAI:
      return generateOpenAiFlyerImage(input)
    case AI_FLYER_PROVIDER_GEMINI:
      return generateGeminiFlyerImage(input)
    case AI_FLYER_PROVIDER_ANTHROPIC:
      return generateAnthropicFlyerImage(input)
    default: {
      const _exhaustive: never = input.provider
      throw new Error(`Unsupported AI flyer provider: ${String(_exhaustive)}`)
    }
  }
}
