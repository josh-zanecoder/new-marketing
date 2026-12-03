import { describe, expect, it } from 'vitest'
import {
  FLYER_AE_FIELD_EMAIL,
  FLYER_AE_FIELD_NAME
} from '../../constants/flyerAePlacement'
import { buildDefaultFlyerAePlacement } from '../buildDefaultFlyerAePlacement'
import {
  patchFlyerAePlacement,
  placeFlyerAeField,
  removeFlyerAeField
} from '../editFlyerAePlacements'

describe('editFlyerAePlacements', () => {
  it('adds a default placement on the given page', () => {
    const result = placeFlyerAeField([], FLYER_AE_FIELD_NAME, 1)
    expect(result).toEqual([buildDefaultFlyerAePlacement(FLYER_AE_FIELD_NAME, 1)])
  })

  it('moves an existing field to another page and keeps its style', () => {
    const start = patchFlyerAePlacement(
      placeFlyerAeField([], FLYER_AE_FIELD_NAME, 0),
      FLYER_AE_FIELD_NAME,
      { fontSize: 20, bold: true }
    )
    const moved = placeFlyerAeField(start, FLYER_AE_FIELD_NAME, 2)
    expect(moved).toHaveLength(1)
    expect(moved[0]).toMatchObject({ page: 2, fontSize: 20, bold: true })
  })

  it('centers a dropped field on the drop point', () => {
    const [placed] = placeFlyerAeField([], FLYER_AE_FIELD_NAME, 1, { x: 0.5, y: 0.5, boxHeight: 0.02 })
    expect(placed!.page).toBe(1)
    expect(placed!.x + placed!.width / 2).toBeCloseTo(0.5)
    expect(placed!.y).toBeCloseTo(0.49)
  })

  it('removes only the requested field', () => {
    const both = placeFlyerAeField(
      placeFlyerAeField([], FLYER_AE_FIELD_NAME, 0),
      FLYER_AE_FIELD_EMAIL,
      0
    )
    expect(removeFlyerAeField(both, FLYER_AE_FIELD_NAME).map((p) => p.field)).toEqual([
      FLYER_AE_FIELD_EMAIL
    ])
  })

  it('re-clamps patched values', () => {
    const start = placeFlyerAeField([], FLYER_AE_FIELD_NAME, 0)
    const [patched] = patchFlyerAePlacement(start, FLYER_AE_FIELD_NAME, { x: 9, y: 9 })
    expect(patched!.x + patched!.width).toBeLessThanOrEqual(1)
    expect(patched!.y).toBe(1)
  })
})
