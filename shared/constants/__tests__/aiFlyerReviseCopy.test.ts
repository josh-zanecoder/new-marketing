import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_REVISE_BUTTON_LABEL,
  AI_FLYER_REVISE_LOADER_TITLE,
  AI_FLYER_REVISE_MODAL_TITLE,
  AI_FLYER_REVISE_SUBMIT_LABEL
} from '../aiFlyerReviseCopy'

describe('aiFlyerReviseCopy', () => {
  it('exposes stable revise labels', () => {
    expect(AI_FLYER_REVISE_BUTTON_LABEL).toBe('Revise with AI')
    expect(AI_FLYER_REVISE_MODAL_TITLE).toContain('Revise')
    expect(AI_FLYER_REVISE_SUBMIT_LABEL).toContain('revision')
    expect(AI_FLYER_REVISE_LOADER_TITLE).toContain('Revising')
  })
})
