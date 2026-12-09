import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_MODEL_COST_TIER_BADGE_CLASSES,
  AI_FLYER_MODEL_COST_TIER_CHEAP,
  AI_FLYER_MODEL_COST_TIER_EXPENSIVE,
  aiFlyerModelCostTier,
  aiFlyerModelCostTierBadgeClassesForTier,
  aiFlyerModelCostTierLabel
} from '../aiFlyerModelCostTier'
import { aiFlyerModelOptionLabel, aiFlyerModelOptionsForProvider } from '../aiFlyerGenerateModels'

describe('aiFlyerModelCostTier', () => {
  it('tags cheap vs expensive models', () => {
    expect(aiFlyerModelCostTier('gemini-3.1-flash-lite-image')).toBe(
      AI_FLYER_MODEL_COST_TIER_CHEAP
    )
    expect(aiFlyerModelCostTier('gemini-3-pro-image')).toBe(
      AI_FLYER_MODEL_COST_TIER_EXPENSIVE
    )
    expect(aiFlyerModelCostTier('claude-haiku-5-5')).toBe(AI_FLYER_MODEL_COST_TIER_CHEAP)
    expect(aiFlyerModelCostTier('claude-opus-5-5')).toBe(
      AI_FLYER_MODEL_COST_TIER_EXPENSIVE
    )
    expect(aiFlyerModelCostTier('gpt-image-2.5-flare')).toBe(AI_FLYER_MODEL_COST_TIER_CHEAP)
    expect(aiFlyerModelCostTier('gpt-image-2.6-sunburst')).toBe(
      AI_FLYER_MODEL_COST_TIER_EXPENSIVE
    )
  })

  it('exposes badge classes and option cost fields for UI', () => {
    expect(aiFlyerModelCostTierLabel('claude-opus-5-5')).toBe('Expensive')
    expect(aiFlyerModelOptionLabel('claude-haiku-5-5')).toBe('Claude Haiku 5.5')
    expect(aiFlyerModelCostTierBadgeClassesForTier('cheap')).toBe(
      AI_FLYER_MODEL_COST_TIER_BADGE_CLASSES.cheap
    )
    expect(AI_FLYER_MODEL_COST_TIER_BADGE_CLASSES.cheap).toContain('emerald')
    expect(AI_FLYER_MODEL_COST_TIER_BADGE_CLASSES.expensive).toContain('amber')
    const openai = aiFlyerModelOptionsForProvider('openai')
    expect(openai.every((o) => o.costTier === 'cheap' || o.costTier === 'expensive')).toBe(
      true
    )
    expect(openai.some((o) => o.costTierLabel === 'Cheap')).toBe(true)
    expect(openai.some((o) => o.costTierLabel === 'Expensive')).toBe(true)
  })
})
