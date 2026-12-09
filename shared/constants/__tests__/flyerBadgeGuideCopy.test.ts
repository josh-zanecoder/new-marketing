import { describe, expect, it } from 'vitest'
import { FLYER_AE_PRINT_SOURCES } from '../flyerAePrintSource'
import { FLYER_BADGE_GUIDE_SOURCE_ITEMS } from '../flyerBadgeGuideCopy'

describe('flyerBadgeGuideCopy', () => {
  it('explains every "whose info" option exactly once', () => {
    expect(FLYER_BADGE_GUIDE_SOURCE_ITEMS.map((item) => item.source)).toEqual([...FLYER_AE_PRINT_SOURCES])
  })
})
