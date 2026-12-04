import { describe, expect, it } from 'vitest'
import { FLYER_AE_IMAGE_PAGE_WIDTH_PT } from '../../constants/flyerAeImagePage'
import { flyerAeImagePageSize } from '../flyerAeImagePage'

describe('flyerAeImagePageSize', () => {
  it('fixes the width and keeps the aspect ratio', () => {
    const size = flyerAeImagePageSize(1000, 2000)
    expect(size.widthPt).toBe(FLYER_AE_IMAGE_PAGE_WIDTH_PT)
    expect(size.heightPt).toBe(FLYER_AE_IMAGE_PAGE_WIDTH_PT * 2)
  })

  it('falls back to a square page for unreadable sizes', () => {
    const size = flyerAeImagePageSize(0, 0)
    expect(size).toEqual({
      widthPt: FLYER_AE_IMAGE_PAGE_WIDTH_PT,
      heightPt: FLYER_AE_IMAGE_PAGE_WIDTH_PT
    })
  })
})
