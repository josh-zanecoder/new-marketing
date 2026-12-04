import { describe, expect, it } from 'vitest'
import {
  FLYER_AE_FIELDS,
  FLYER_AE_FIELD_LABELS,
  FLYER_AE_FIELD_SAMPLES,
  FLYER_AE_FONT_SIZE_DEFAULT,
  FLYER_AE_FONT_SIZE_MAX,
  FLYER_AE_FONT_SIZE_MIN,
  FLYER_AE_MAX_PLACEMENTS
} from '../flyerAePlacement'

describe('flyerAePlacement constants', () => {
  it('lists name, phone and email with labels and editor samples', () => {
    expect([...FLYER_AE_FIELDS]).toEqual(['name', 'phone', 'email'])
    for (const field of FLYER_AE_FIELDS) {
      expect(FLYER_AE_FIELD_LABELS[field]).toBeTruthy()
      expect(FLYER_AE_FIELD_SAMPLES[field]).toBeTruthy()
    }
    expect(FLYER_AE_MAX_PLACEMENTS).toBe(3)
  })

  it('keeps the default font size inside the allowed range', () => {
    expect(FLYER_AE_FONT_SIZE_DEFAULT).toBeGreaterThanOrEqual(FLYER_AE_FONT_SIZE_MIN)
    expect(FLYER_AE_FONT_SIZE_DEFAULT).toBeLessThanOrEqual(FLYER_AE_FONT_SIZE_MAX)
  })
})
