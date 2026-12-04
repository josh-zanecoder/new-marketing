import { describe, expect, it } from 'vitest'
import {
  FLYER_AE_COLOR_DEFAULT,
  FLYER_AE_FIELD_EMAIL,
  FLYER_AE_FIELD_NAME,
  FLYER_AE_FIELD_PHONE,
  FLYER_AE_FONT_SIZE_MAX
} from '../../constants/flyerAePlacement'
import { FLYER_AE_FONT_DEFAULT } from '../../constants/flyerAeFont'
import {
  FlyerAePlacementError,
  normalizeFlyerAePlacements
} from '../normalizeFlyerAePlacements'

const base = {
  field: FLYER_AE_FIELD_NAME,
  page: 0,
  x: 0.1,
  y: 0.2,
  width: 0.4,
  fontSize: 14,
  color: '#112233',
  align: 'left',
  bold: false,
  font: 'Georgia'
}

describe('normalizeFlyerAePlacements', () => {
  it('keeps a valid placement', () => {
    expect(normalizeFlyerAePlacements([base])).toEqual([base])
  })

  it('clamps coordinates, width and font size', () => {
    const [placement] = normalizeFlyerAePlacements([
      { ...base, x: 5, y: -1, width: 0.5, fontSize: 999 }
    ])
    expect(placement?.x).toBeCloseTo(0.5)
    expect(placement?.y).toBe(0)
    expect(placement?.fontSize).toBe(FLYER_AE_FONT_SIZE_MAX)
  })

  it('falls back to defaults for bad color / align and strict bold', () => {
    const [placement] = normalizeFlyerAePlacements([
      { ...base, color: 'red', align: 'justify', bold: 'yes' }
    ])
    expect(placement?.color).toBe(FLYER_AE_COLOR_DEFAULT)
    expect(placement?.align).toBe('left')
    expect(placement?.bold).toBe(false)
  })

  it('defaults a missing or unknown font (older saved placements have none)', () => {
    const { font: _font, ...withoutFont } = base
    expect(normalizeFlyerAePlacements([withoutFont])[0]?.font).toBe(FLYER_AE_FONT_DEFAULT)
    expect(normalizeFlyerAePlacements([{ ...base, font: 'comic' }])[0]?.font).toBe(
      FLYER_AE_FONT_DEFAULT
    )
  })

  it('maps legacy font ids onto TipTap labels', () => {
    expect(normalizeFlyerAePlacements([{ ...base, font: 'serif' }])[0]?.font).toBe('Times New Roman')
  })

  it('keeps the last entry per field and orders by field', () => {
    const result = normalizeFlyerAePlacements([
      { ...base, field: FLYER_AE_FIELD_EMAIL },
      { ...base, field: FLYER_AE_FIELD_NAME, y: 0.1 },
      { ...base, field: FLYER_AE_FIELD_NAME, y: 0.3 },
      { ...base, field: FLYER_AE_FIELD_PHONE }
    ])
    expect(result.map((p) => p.field)).toEqual([
      FLYER_AE_FIELD_NAME,
      FLYER_AE_FIELD_PHONE,
      FLYER_AE_FIELD_EMAIL
    ])
    expect(result[0]?.y).toBe(0.3)
  })

  it('rejects malformed input', () => {
    expect(() => normalizeFlyerAePlacements('nope')).toThrow(FlyerAePlacementError)
    expect(() => normalizeFlyerAePlacements([{ ...base, field: 'ssn' }])).toThrow(
      FlyerAePlacementError
    )
    expect(() => normalizeFlyerAePlacements([{ ...base, page: -1 }])).toThrow(FlyerAePlacementError)
    expect(() => normalizeFlyerAePlacements([{ ...base, x: Number.NaN }])).toThrow(
      FlyerAePlacementError
    )
    expect(() => normalizeFlyerAePlacements([null])).toThrow(FlyerAePlacementError)
  })

  it('accepts an empty list (clears AE info)', () => {
    expect(normalizeFlyerAePlacements([])).toEqual([])
  })
})
