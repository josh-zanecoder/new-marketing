import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_CREATE_BUTTON_LABEL,
  AI_FLYER_CREATE_DROPZONE_TITLE,
  AI_FLYER_CREATE_FORMAT_CHIP_LABEL,
  AI_FLYER_CREATE_FORMAT_CHIP_TITLE,
  AI_FLYER_CREATE_MODAL_SUBTITLE,
  AI_FLYER_CREATE_PROMPT_MAX_LENGTH,
  AI_FLYER_CREATE_REFERENCES_MAX
} from '../aiFlyerCreateCopy'

describe('aiFlyerCreateCopy', () => {
  it('exposes stable button label, prompt limit, and reference attach cap', () => {
    expect(AI_FLYER_CREATE_BUTTON_LABEL).toBe('Create with AI')
    expect(AI_FLYER_CREATE_PROMPT_MAX_LENGTH).toBe(2000)
    expect(AI_FLYER_CREATE_REFERENCES_MAX).toBe(5)
  })

  it('keeps modal subtitle short and includes format + dropzone copy', () => {
    expect(AI_FLYER_CREATE_MODAL_SUBTITLE.length).toBeLessThan(140)
    expect(AI_FLYER_CREATE_FORMAT_CHIP_LABEL).not.toMatch(/\d{3,}/)
    expect(AI_FLYER_CREATE_FORMAT_CHIP_LABEL).toContain('Portrait')
    expect(AI_FLYER_CREATE_FORMAT_CHIP_TITLE).toContain('1080')
    expect(AI_FLYER_CREATE_DROPZONE_TITLE.length).toBeGreaterThan(0)
  })
})
