import { describe, expect, it } from 'vitest'
import { FLYER_PREVIEW_CLOSE_LABEL } from '../flyerPreviewCopy'

describe('flyerPreviewCopy', () => {
  it('exposes the lightbox close label', () => {
    expect(FLYER_PREVIEW_CLOSE_LABEL).toBe('Close')
  })
})
