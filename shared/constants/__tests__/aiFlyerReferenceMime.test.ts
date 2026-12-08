import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_OPENAI_REFERENCE_MIMES,
  AI_FLYER_SVG_MIME
} from '../aiFlyerReferenceMime'

describe('aiFlyerReferenceMime', () => {
  it('lists OpenAI-supported reference mimes and SVG', () => {
    expect(AI_FLYER_OPENAI_REFERENCE_MIMES).toContain('image/png')
    expect(AI_FLYER_OPENAI_REFERENCE_MIMES).toContain('image/jpeg')
    expect(AI_FLYER_OPENAI_REFERENCE_MIMES).toContain('image/webp')
    expect(AI_FLYER_OPENAI_REFERENCE_MIMES).not.toContain(AI_FLYER_SVG_MIME)
  })
})
