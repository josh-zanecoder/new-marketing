/**
 * AI providers for Marketing Flyers generation (superadmin-configured per tenant).
 */
export const AI_FLYER_PROVIDER_OPENAI = 'openai' as const
export const AI_FLYER_PROVIDER_ANTHROPIC = 'anthropic' as const
export const AI_FLYER_PROVIDER_GEMINI = 'gemini' as const

export const AI_FLYER_PROVIDERS = [
  AI_FLYER_PROVIDER_OPENAI,
  AI_FLYER_PROVIDER_ANTHROPIC,
  AI_FLYER_PROVIDER_GEMINI
] as const

export type AiFlyerProvider = (typeof AI_FLYER_PROVIDERS)[number]

export const AI_FLYER_PROVIDER_LABELS: Record<AiFlyerProvider, string> = {
  [AI_FLYER_PROVIDER_OPENAI]: 'OpenAI',
  [AI_FLYER_PROVIDER_ANTHROPIC]: 'Anthropic',
  [AI_FLYER_PROVIDER_GEMINI]: 'Gemini'
}

/** Missing / unknown → null (not configured). */
export function parseAiFlyerProvider(raw: unknown): AiFlyerProvider | null {
  if (typeof raw !== 'string') return null
  const normalized = raw.trim().toLowerCase()
  return (AI_FLYER_PROVIDERS as readonly string[]).includes(normalized)
    ? (normalized as AiFlyerProvider)
    : null
}
