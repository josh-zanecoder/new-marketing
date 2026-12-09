import type { AiFlyerProvider } from './aiFlyerProvider'
import {
  AI_FLYER_PROVIDER_ANTHROPIC,
  AI_FLYER_PROVIDER_GEMINI,
  AI_FLYER_PROVIDER_OPENAI
} from './aiFlyerProvider'
import {
  aiFlyerModelCostTier,
  aiFlyerModelCostTierLabel,
  type AiFlyerModelCostTier
} from './aiFlyerModelCostTier'

/**
 * Allowlisted generation models from provider docs (selectable in admin).
 *
 * OpenAI Images API `model` — https://developers.openai.com/api/docs/guides/image-generation
 * Gemini generateContent image models — Google Cloud Gemini image-generation docs
 * Anthropic Messages API `model` (SVG→PNG path; no native image API) —
 *   https://platform.claude.com/docs/en/models/overview
 */

export const AI_FLYER_OPENAI_MODELS = [
  'gpt-image-2.6-flare',
  'gpt-image-2.6-sunburst',
  'gpt-image-2.5-flare',
  'gpt-image-2.5-sunburst',
  'gpt-image-2',
  'chatgpt-image-latest'
] as const

export const AI_FLYER_GEMINI_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-3.1-flash-lite-image',
  'gemini-3-pro-image',
  'gemini-2.5-flash-image',
  'gemini-nano-banana-2.1'
] as const

export const AI_FLYER_ANTHROPIC_MODELS = [
  'claude-sonnet-5-5',
  'claude-sonnet-5',
  'claude-opus-5-5',
  'claude-opus-5',
  'claude-haiku-5-5',
  'claude-sonnet-4-6',
  'claude-opus-4-6',
  'claude-haiku-4-5-20251001'
] as const

export type AiFlyerOpenAiModel = (typeof AI_FLYER_OPENAI_MODELS)[number]
export type AiFlyerGeminiModel = (typeof AI_FLYER_GEMINI_MODELS)[number]
export type AiFlyerAnthropicModel = (typeof AI_FLYER_ANTHROPIC_MODELS)[number]
export type AiFlyerModelId =
  | AiFlyerOpenAiModel
  | AiFlyerGeminiModel
  | AiFlyerAnthropicModel

export const AI_FLYER_DEFAULT_MODEL_BY_PROVIDER: Record<AiFlyerProvider, AiFlyerModelId> = {
  [AI_FLYER_PROVIDER_OPENAI]: 'gpt-image-2.6-flare',
  [AI_FLYER_PROVIDER_GEMINI]: 'gemini-3.1-flash-image',
  [AI_FLYER_PROVIDER_ANTHROPIC]: 'claude-sonnet-5-5'
}

export const AI_FLYER_MODEL_LABELS: Record<AiFlyerModelId, string> = {
  'gpt-image-2.6-flare': 'GPT Image 2.6 Flare (fast)',
  'gpt-image-2.6-sunburst': 'GPT Image 2.6 Sunburst (detail)',
  'gpt-image-2.5-flare': 'GPT Image 2.5 Flare',
  'gpt-image-2.5-sunburst': 'GPT Image 2.5 Sunburst',
  'gpt-image-2': 'GPT Image 2',
  'chatgpt-image-latest': 'ChatGPT Image (latest)',
  'gemini-3.1-flash-image': 'Gemini 3.1 Flash Image',
  'gemini-3.1-flash-lite-image': 'Gemini 3.1 Flash Lite Image',
  'gemini-3-pro-image': 'Gemini 3 Pro Image',
  'gemini-2.5-flash-image': 'Gemini 2.5 Flash Image (legacy)',
  'gemini-nano-banana-2.1': 'Gemini Nano Banana 2.1',
  'claude-sonnet-5-5': 'Claude Sonnet 5.5',
  'claude-sonnet-5': 'Claude Sonnet 5',
  'claude-opus-5-5': 'Claude Opus 5.5',
  'claude-opus-5': 'Claude Opus 5',
  'claude-haiku-5-5': 'Claude Haiku 5.5',
  'claude-sonnet-4-6': 'Claude Sonnet 4.6 (legacy)',
  'claude-opus-4-6': 'Claude Opus 4.6 (legacy)',
  'claude-haiku-4-5-20251001': 'Claude Haiku 4.5'
}

/** @deprecated use AI_FLYER_DEFAULT_MODEL_BY_PROVIDER.openai */
export const AI_FLYER_OPENAI_IMAGE_MODEL =
  AI_FLYER_DEFAULT_MODEL_BY_PROVIDER.openai
/** @deprecated use AI_FLYER_DEFAULT_MODEL_BY_PROVIDER.gemini */
export const AI_FLYER_GEMINI_IMAGE_MODEL =
  AI_FLYER_DEFAULT_MODEL_BY_PROVIDER.gemini
/** @deprecated use AI_FLYER_DEFAULT_MODEL_BY_PROVIDER.anthropic */
export const AI_FLYER_ANTHROPIC_TEXT_MODEL =
  AI_FLYER_DEFAULT_MODEL_BY_PROVIDER.anthropic

export const AI_FLYER_OPENAI_IMAGES_GENERATIONS_URL =
  'https://api.openai.com/v1/images/generations' as const
export const AI_FLYER_OPENAI_IMAGES_EDITS_URL =
  'https://api.openai.com/v1/images/edits' as const
export const AI_FLYER_ANTHROPIC_MESSAGES_URL =
  'https://api.anthropic.com/v1/messages' as const
export const AI_FLYER_ANTHROPIC_VERSION = '2023-06-01' as const

export function geminiGenerateContentUrl(model: string): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`
}

export function aiFlyerModelsForProvider(
  provider: AiFlyerProvider
): readonly AiFlyerModelId[] {
  if (provider === AI_FLYER_PROVIDER_OPENAI) return AI_FLYER_OPENAI_MODELS
  if (provider === AI_FLYER_PROVIDER_GEMINI) return AI_FLYER_GEMINI_MODELS
  return AI_FLYER_ANTHROPIC_MODELS
}

export function defaultAiFlyerModelForProvider(
  provider: AiFlyerProvider
): AiFlyerModelId {
  return AI_FLYER_DEFAULT_MODEL_BY_PROVIDER[provider]
}

/**
 * Parse a stored model for a provider. Unknown / wrong-provider → that provider’s default.
 */
export function parseAiFlyerModel(
  provider: AiFlyerProvider,
  raw: unknown
): AiFlyerModelId {
  const allowed = aiFlyerModelsForProvider(provider)
  if (typeof raw === 'string') {
    const id = raw.trim()
    if ((allowed as readonly string[]).includes(id)) {
      return id as AiFlyerModelId
    }
  }
  return defaultAiFlyerModelForProvider(provider)
}

export function aiFlyerModelOptionLabel(model: AiFlyerModelId): string {
  return AI_FLYER_MODEL_LABELS[model]
}

export function aiFlyerModelOptionsForProvider(provider: AiFlyerProvider): Array<{
  value: AiFlyerModelId
  label: string
  costTier: AiFlyerModelCostTier
  costTierLabel: string
}> {
  return aiFlyerModelsForProvider(provider).map((value) => ({
    value,
    label: aiFlyerModelOptionLabel(value),
    costTier: aiFlyerModelCostTier(value),
    costTierLabel: aiFlyerModelCostTierLabel(value)
  }))
}
