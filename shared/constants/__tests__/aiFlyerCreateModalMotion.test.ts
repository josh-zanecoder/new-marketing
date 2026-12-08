import { describe, expect, it } from 'vitest'
import { AI_FLYER_CREATE_MODAL_TRANSITION } from '../aiFlyerCreateModalMotion'

describe('aiFlyerCreateModalMotion', () => {
  it('exposes the create modal transition name', () => {
    expect(AI_FLYER_CREATE_MODAL_TRANSITION).toBe('ai-flyer-create-modal')
  })
})
