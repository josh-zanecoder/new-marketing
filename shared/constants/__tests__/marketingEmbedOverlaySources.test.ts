import { describe, expect, it } from 'vitest'
import {
  MARKETING_EMBED_OVERLAY_AI_FLYER_CREATE,
  MARKETING_EMBED_OVERLAY_FLYER_PREVIEW
} from '../marketingEmbedOverlaySources'

describe('marketingEmbedOverlaySources', () => {
  it('keeps distinct overlay source ids', () => {
    expect(MARKETING_EMBED_OVERLAY_FLYER_PREVIEW).toBe('flyer-preview')
    expect(MARKETING_EMBED_OVERLAY_AI_FLYER_CREATE).toBe('ai-flyer-create')
    expect(MARKETING_EMBED_OVERLAY_FLYER_PREVIEW).not.toBe(
      MARKETING_EMBED_OVERLAY_AI_FLYER_CREATE
    )
  })
})
