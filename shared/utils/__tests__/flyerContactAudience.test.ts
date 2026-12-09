import { describe, expect, it } from 'vitest'
import {
  FLYER_AE_FIELD_NMLS,
  FLYER_AE_FIELDS,
  FLYER_AE_WHOLESALE_FIELDS
} from '../../constants/flyerAePlacement'
import {
  FLYER_CONTACT_AUDIENCE_RETAIL,
  FLYER_CONTACT_AUDIENCE_WHOLESALE
} from '../../constants/flyerContactAudience'
import {
  flyerContactAudienceFromFlag,
  flyerContactFieldsForAudience,
  localizeFlyerContactCopy
} from '../flyerContactAudience'

describe('flyerContactAudienceFromFlag', () => {
  it('is retail only for a strict true', () => {
    expect(flyerContactAudienceFromFlag(true)).toBe(FLYER_CONTACT_AUDIENCE_RETAIL)
    expect(flyerContactAudienceFromFlag(false)).toBe(FLYER_CONTACT_AUDIENCE_WHOLESALE)
    expect(flyerContactAudienceFromFlag('true')).toBe(FLYER_CONTACT_AUDIENCE_WHOLESALE)
    expect(flyerContactAudienceFromFlag(undefined)).toBe(FLYER_CONTACT_AUDIENCE_WHOLESALE)
  })
})

describe('localizeFlyerContactCopy', () => {
  it('keeps wholesale copy as written', () => {
    expect(localizeFlyerContactCopy('Add AE info', FLYER_CONTACT_AUDIENCE_WHOLESALE)).toBe('Add AE info')
  })

  it('swaps whole-word AE / AEs for LO / LOs on retail', () => {
    expect(localizeFlyerContactCopy('Add AE info', FLYER_CONTACT_AUDIENCE_RETAIL)).toBe('Add LO info')
    expect(localizeFlyerContactCopy('No AEs found', FLYER_CONTACT_AUDIENCE_RETAIL)).toBe('No LOs found')
    expect(localizeFlyerContactCopy('AE name', FLYER_CONTACT_AUDIENCE_RETAIL)).toBe('LO name')
  })

  it('does not touch AE inside other words', () => {
    expect(localizeFlyerContactCopy('AEGIS AErial', FLYER_CONTACT_AUDIENCE_RETAIL)).toBe('AEGIS AErial')
  })
})

describe('flyerContactFieldsForAudience', () => {
  it('offers NMLS on retail only', () => {
    expect(flyerContactFieldsForAudience(FLYER_CONTACT_AUDIENCE_RETAIL)).toEqual(FLYER_AE_FIELDS)
    expect(flyerContactFieldsForAudience(FLYER_CONTACT_AUDIENCE_WHOLESALE)).toEqual(FLYER_AE_WHOLESALE_FIELDS)
    expect(flyerContactFieldsForAudience(FLYER_CONTACT_AUDIENCE_WHOLESALE)).not.toContain(FLYER_AE_FIELD_NMLS)
  })
})
