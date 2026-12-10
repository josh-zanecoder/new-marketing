import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_PROVIDER_ANTHROPIC,
  AI_FLYER_PROVIDER_GEMINI,
  AI_FLYER_PROVIDER_OPENAI,
  parseAiFlyerProvider
} from '../aiFlyerProvider'

describe('parseAiFlyerProvider', () => {
  it('accepts known providers case-insensitively', () => {
    expect(parseAiFlyerProvider('openai')).toBe(AI_FLYER_PROVIDER_OPENAI)
    expect(parseAiFlyerProvider('Anthropic')).toBe(AI_FLYER_PROVIDER_ANTHROPIC)
    expect(parseAiFlyerProvider(' GEMINI ')).toBe(AI_FLYER_PROVIDER_GEMINI)
  })

  it('returns null for missing or unknown values', () => {
    expect(parseAiFlyerProvider(undefined)).toBeNull()
    expect(parseAiFlyerProvider(null)).toBeNull()
    expect(parseAiFlyerProvider('')).toBeNull()
    expect(parseAiFlyerProvider('cohere')).toBeNull()
    expect(parseAiFlyerProvider(1)).toBeNull()
  })
})
