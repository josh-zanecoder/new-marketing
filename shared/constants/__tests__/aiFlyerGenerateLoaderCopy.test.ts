import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_GENERATE_LOADER_HINTS,
  AI_FLYER_GENERATE_LOADER_HINT_ROTATE_MS,
  AI_FLYER_GENERATE_LOADER_TITLE
} from '../aiFlyerGenerateLoaderCopy'

describe('aiFlyerGenerateLoaderCopy', () => {
  it('exposes title and rotating hints', () => {
    expect(AI_FLYER_GENERATE_LOADER_TITLE).toContain('Generating')
    expect(AI_FLYER_GENERATE_LOADER_HINTS.length).toBeGreaterThan(2)
    expect(AI_FLYER_GENERATE_LOADER_HINT_ROTATE_MS).toBeGreaterThan(1000)
  })

  it('keeps loader hints free of pixel sizes', () => {
    for (const hint of AI_FLYER_GENERATE_LOADER_HINTS) {
      expect(hint).not.toMatch(/\d{3,}\s*[×x]\s*\d{3,}/)
    }
  })
})
