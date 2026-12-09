import { describe, expect, it } from 'vitest'
import { AI_FLYER_CREATE_MODAL_TRANSITION } from '../aiFlyerCreateModalMotion'
import { FLYER_SHARE_MODAL_TRANSITION } from '../flyerShareModalMotion'

describe('flyerShareModalMotion', () => {
  it('reuses the Create with AI backdrop fade + panel rise', () => {
    expect(FLYER_SHARE_MODAL_TRANSITION).toBe(AI_FLYER_CREATE_MODAL_TRANSITION)
  })
})
