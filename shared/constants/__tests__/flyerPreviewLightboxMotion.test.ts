import { describe, expect, it } from 'vitest'
import { FLYER_PREVIEW_LIGHTBOX_TRANSITION } from '../flyerPreviewLightboxMotion'

describe('flyerPreviewLightboxMotion', () => {
  it('exposes the lightbox transition name', () => {
    expect(FLYER_PREVIEW_LIGHTBOX_TRANSITION).toBe('flyer-preview-lightbox')
  })
})
