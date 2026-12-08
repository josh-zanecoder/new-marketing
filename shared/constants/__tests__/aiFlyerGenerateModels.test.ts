import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_DEFAULT_MODEL_BY_PROVIDER,
  aiFlyerModelsForProvider,
  parseAiFlyerModel
} from '../aiFlyerGenerateModels'

describe('aiFlyerGenerateModels', () => {
  it('exposes selectable models per provider', () => {
    expect(aiFlyerModelsForProvider('openai').length).toBeGreaterThan(1)
    expect(aiFlyerModelsForProvider('gemini').length).toBeGreaterThan(1)
    expect(aiFlyerModelsForProvider('anthropic').length).toBeGreaterThan(1)
  })

  it('parses allowlisted models and falls back to provider default', () => {
    expect(parseAiFlyerModel('openai', 'gpt-image-2.6-sunburst')).toBe(
      'gpt-image-2.6-sunburst'
    )
    expect(parseAiFlyerModel('openai', 'not-a-model')).toBe(
      AI_FLYER_DEFAULT_MODEL_BY_PROVIDER.openai
    )
    expect(parseAiFlyerModel('gemini', 'gpt-image-2.6-flare')).toBe(
      AI_FLYER_DEFAULT_MODEL_BY_PROVIDER.gemini
    )
    expect(parseAiFlyerModel('anthropic', 'claude-sonnet-5-5')).toBe(
      'claude-sonnet-5-5'
    )
    expect(parseAiFlyerModel('anthropic', 'claude-sonnet-4-6')).toBe(
      'claude-sonnet-4-6'
    )
  })
})
