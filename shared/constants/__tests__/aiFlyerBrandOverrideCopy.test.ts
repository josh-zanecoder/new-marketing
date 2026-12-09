import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_BRAND_OVERRIDE_BUTTON_LABEL,
  AI_FLYER_BRAND_OVERRIDE_HINT,
  AI_FLYER_BRAND_OVERRIDE_MODAL_NOTE
} from '../aiFlyerBrandOverrideCopy'

describe('aiFlyerBrandOverrideCopy', () => {
  it('tells tenants what they can override', () => {
    expect(AI_FLYER_BRAND_OVERRIDE_BUTTON_LABEL).toBe('Brand settings')
    expect(AI_FLYER_BRAND_OVERRIDE_HINT).toMatch(/^You can override/)
  })

  it('states provider, model, and API key stay with the administrator', () => {
    expect(AI_FLYER_BRAND_OVERRIDE_MODAL_NOTE).toMatch(/Provider, model and API key/)
  })
})
