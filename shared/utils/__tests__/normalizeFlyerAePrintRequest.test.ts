import { describe, expect, it } from 'vitest'
import { FLYER_AE_MANUAL_VALUE_MAX_LENGTH } from '../../constants/flyerAePrintSource'
import {
  cleanFlyerAeManualValue,
  FlyerAePrintRequestError,
  normalizeFlyerAePrintRequest
} from '../normalizeFlyerAePrintRequest'

describe('normalizeFlyerAePrintRequest', () => {
  it('treats an empty body or missing source as "my info"', () => {
    expect(normalizeFlyerAePrintRequest(undefined)).toEqual({ source: 'self' })
    expect(normalizeFlyerAePrintRequest({})).toEqual({ source: 'self' })
  })

  it('normalizes the AE email', () => {
    expect(normalizeFlyerAePrintRequest({ source: 'ae', aeEmail: '  Dana@Acme.com ' })).toEqual({
      source: 'ae',
      aeEmail: 'dana@acme.com'
    })
  })

  it('cleans manual values and requires at least one', () => {
    expect(
      normalizeFlyerAePrintRequest({
        source: 'manual',
        values: { name: '  Dana\n Lee ', phone: 42, email: '', nmls: '' }
      })
    ).toEqual({ source: 'manual', values: { name: 'Dana Lee', phone: '', email: '', nmls: '' } })

    expect(() =>
      normalizeFlyerAePrintRequest({ source: 'manual', values: { name: '  ' } })
    ).toThrow(FlyerAePrintRequestError)
  })

  it('keeps typed phone numbers to a US number (max 10 digits)', () => {
    expect(
      normalizeFlyerAePrintRequest({
        source: 'manual',
        values: { name: 'Dana', phone: '(213) 123-123123123123', email: '', nmls: '' }
      })
    ).toEqual({ source: 'manual', values: { name: 'Dana', phone: '(213) 123-1231', email: '', nmls: '' } })
  })

  it('prints typed NMLS ids as "NMLS #id"', () => {
    expect(
      normalizeFlyerAePrintRequest({
        source: 'manual',
        values: { name: '', phone: '', email: '', nmls: 'nmls 123456' }
      })
    ).toEqual({ source: 'manual', values: { name: '', phone: '', email: '', nmls: 'NMLS #123456' } })
  })

  it('rejects malformed requests', () => {
    expect(() => normalizeFlyerAePrintRequest('self')).toThrow(FlyerAePrintRequestError)
    expect(() => normalizeFlyerAePrintRequest({ source: 'ae' })).toThrow(FlyerAePrintRequestError)
    expect(() => normalizeFlyerAePrintRequest({ source: 'boss' })).toThrow(FlyerAePrintRequestError)
  })
})

describe('cleanFlyerAeManualValue', () => {
  it('strips control characters and caps the length', () => {
    expect(cleanFlyerAeManualValue('a\u0000b\tc')).toBe('a b c')
    expect(cleanFlyerAeManualValue('x'.repeat(500))).toHaveLength(FLYER_AE_MANUAL_VALUE_MAX_LENGTH)
    expect(cleanFlyerAeManualValue(null)).toBe('')
  })
})
