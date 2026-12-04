import { describe, expect, it } from 'vitest'
import {
  buildFlyerAeAlignedWithLabel,
  FLYER_AE_ALIGN_EPSILON,
  FLYER_AE_ALIGN_PAGE_CENTER,
  FLYER_AE_ALIGN_SNAP_PX
} from '../flyerAeAlignment'

describe('flyerAeAlignment constants', () => {
  it('snaps within a few pixels and tolerates float noise only', () => {
    expect(FLYER_AE_ALIGN_SNAP_PX).toBeGreaterThan(0)
    expect(FLYER_AE_ALIGN_EPSILON).toBeLessThan(0.01)
    expect(FLYER_AE_ALIGN_PAGE_CENTER).toBe(0.5)
  })

  it('labels field-to-field alignment', () => {
    expect(buildFlyerAeAlignedWithLabel('Email')).toBe('Lined up with Email')
  })
})
