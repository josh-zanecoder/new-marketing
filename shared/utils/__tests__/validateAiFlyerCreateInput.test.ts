import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_CREATE_NO_KEY_MESSAGE,
  AI_FLYER_CREATE_PROMPT_REQUIRED_MESSAGE
} from '../../constants/aiFlyerCreateCopy'
import { validateAiFlyerCreateInput } from '../validateAiFlyerCreateInput'

describe('validateAiFlyerCreateInput', () => {
  it('requires a configured API key', () => {
    expect(
      validateAiFlyerCreateInput({
        flyerName: 'Spring',
        prompt: 'Make a flyer',
        apiKeyConfigured: false
      })
    ).toEqual({ ok: false, message: AI_FLYER_CREATE_NO_KEY_MESSAGE })
  })

  it('requires prompt and name', () => {
    expect(
      validateAiFlyerCreateInput({
        flyerName: 'Spring',
        prompt: '   ',
        apiKeyConfigured: true
      })
    ).toEqual({ ok: false, message: AI_FLYER_CREATE_PROMPT_REQUIRED_MESSAGE })

    expect(
      validateAiFlyerCreateInput({
        flyerName: '  ',
        prompt: 'Make a flyer',
        apiKeyConfigured: true
      })
    ).toEqual({ ok: false, message: 'Enter a flyer name.' })
  })

  it('returns normalized fields when valid', () => {
    expect(
      validateAiFlyerCreateInput({
        flyerName: '  Spring promo  ',
        prompt: '  Clean wholesale sheet  ',
        apiKeyConfigured: true
      })
    ).toEqual({
      ok: true,
      name: 'Spring promo',
      prompt: 'Clean wholesale sheet'
    })
  })
})
