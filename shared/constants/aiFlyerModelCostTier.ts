import type { AiFlyerModelId } from './aiFlyerGenerateModels'

/** Relative cost tag for admin model picker (within typical flyer generate usage). */
export const AI_FLYER_MODEL_COST_TIER_CHEAP = 'cheap' as const
export const AI_FLYER_MODEL_COST_TIER_EXPENSIVE = 'expensive' as const

export const AI_FLYER_MODEL_COST_TIERS = [
  AI_FLYER_MODEL_COST_TIER_CHEAP,
  AI_FLYER_MODEL_COST_TIER_EXPENSIVE
] as const

export type AiFlyerModelCostTier = (typeof AI_FLYER_MODEL_COST_TIERS)[number]

export const AI_FLYER_MODEL_COST_TIER_LABELS: Record<AiFlyerModelCostTier, string> = {
  [AI_FLYER_MODEL_COST_TIER_CHEAP]: 'Cheap',
  [AI_FLYER_MODEL_COST_TIER_EXPENSIVE]: 'Expensive'
}

/** Tailwind classes for admin cost badges (pill + ring). */
export const AI_FLYER_MODEL_COST_TIER_BADGE_CLASSES: Record<AiFlyerModelCostTier, string> = {
  [AI_FLYER_MODEL_COST_TIER_CHEAP]:
    'inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-800 ring-1 ring-inset ring-emerald-200/90',
  [AI_FLYER_MODEL_COST_TIER_EXPENSIVE]:
    'inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-900 ring-1 ring-inset ring-amber-200/90'
}

/**
 * Relative cost by model family (not exact $ — Flash/Haiku/Flare-lite vs Pro/Opus/Sunburst).
 * Defaults unknown models to expensive so admins do not assume a bargain.
 */
export const AI_FLYER_MODEL_COST_TIER_BY_ID: Record<AiFlyerModelId, AiFlyerModelCostTier> = {
  'gpt-image-2.6-flare': AI_FLYER_MODEL_COST_TIER_EXPENSIVE,
  'gpt-image-2.6-sunburst': AI_FLYER_MODEL_COST_TIER_EXPENSIVE,
  'gpt-image-2.5-flare': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'gpt-image-2.5-sunburst': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'gpt-image-2': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'chatgpt-image-latest': AI_FLYER_MODEL_COST_TIER_EXPENSIVE,
  'gemini-3.1-flash-image': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'gemini-3.1-flash-lite-image': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'gemini-3-pro-image': AI_FLYER_MODEL_COST_TIER_EXPENSIVE,
  'gemini-2.5-flash-image': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'gemini-nano-banana-2.1': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'claude-sonnet-5-5': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'claude-sonnet-5': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'claude-opus-5-5': AI_FLYER_MODEL_COST_TIER_EXPENSIVE,
  'claude-opus-5': AI_FLYER_MODEL_COST_TIER_EXPENSIVE,
  'claude-haiku-5-5': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'claude-sonnet-4-6': AI_FLYER_MODEL_COST_TIER_CHEAP,
  'claude-opus-4-6': AI_FLYER_MODEL_COST_TIER_EXPENSIVE,
  'claude-haiku-4-5-20251001': AI_FLYER_MODEL_COST_TIER_CHEAP
}

export function aiFlyerModelCostTier(model: AiFlyerModelId): AiFlyerModelCostTier {
  return AI_FLYER_MODEL_COST_TIER_BY_ID[model] ?? AI_FLYER_MODEL_COST_TIER_EXPENSIVE
}

export function aiFlyerModelCostTierLabel(model: AiFlyerModelId): string {
  return AI_FLYER_MODEL_COST_TIER_LABELS[aiFlyerModelCostTier(model)]
}

export function aiFlyerModelCostTierBadgeClasses(model: AiFlyerModelId): string {
  return AI_FLYER_MODEL_COST_TIER_BADGE_CLASSES[aiFlyerModelCostTier(model)]
}

export function aiFlyerModelCostTierBadgeClassesForTier(
  tier: AiFlyerModelCostTier
): string {
  return AI_FLYER_MODEL_COST_TIER_BADGE_CLASSES[tier]
}
