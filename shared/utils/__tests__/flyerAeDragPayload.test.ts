import { describe, expect, it } from 'vitest'
import { FLYER_AE_FIELD_PHONE } from '../../constants/flyerAePlacement'
import { buildFlyerAeDragPayload, parseFlyerAeDragPayload } from '../flyerAeDragPayload'

describe('flyerAeDragPayload', () => {
  it('round-trips a palette field', () => {
    expect(parseFlyerAeDragPayload(buildFlyerAeDragPayload(FLYER_AE_FIELD_PHONE))).toBe(
      FLYER_AE_FIELD_PHONE
    )
  })

  it('ignores other drops (links, text, foreign JSON, unknown fields)', () => {
    expect(parseFlyerAeDragPayload('https://example.com')).toBeNull()
    expect(parseFlyerAeDragPayload('')).toBeNull()
    expect(parseFlyerAeDragPayload(undefined)).toBeNull()
    expect(parseFlyerAeDragPayload(JSON.stringify({ type: 'signature' }))).toBeNull()
    expect(
      parseFlyerAeDragPayload(JSON.stringify({ kind: 'flyer-ae-field', field: 'ssn' }))
    ).toBeNull()
  })
})
