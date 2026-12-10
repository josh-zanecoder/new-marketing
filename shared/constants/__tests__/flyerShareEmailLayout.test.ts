import { describe, expect, it } from 'vitest'
import { FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX } from '../flyerShareEmailLayout'

describe('flyerShareEmailLayout', () => {
  it('uses the standard 600px email column', () => {
    expect(FLYER_SHARE_EMAIL_IMAGE_WIDTH_PX).toBe(600)
  })
})
