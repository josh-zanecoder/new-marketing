import { describe, expect, it } from 'vitest'
import {
  defaultFlyerAeSource,
  describeFlyerAeSource,
  flyerAeSourceEqual,
  normalizeStoredFlyerAeSource
} from '../flyerAeSource'

const values = { name: 'Dana Lee', phone: '555-0101', email: 'dana@acme.com', nmls: '' }

describe('normalizeStoredFlyerAeSource', () => {
  it('defaults missing / unknown sources to "whoever prints it"', () => {
    expect(normalizeStoredFlyerAeSource(null)).toEqual(defaultFlyerAeSource())
    expect(normalizeStoredFlyerAeSource({ source: 'boss' })).toEqual(defaultFlyerAeSource())
  })

  it('drops values for self and the email for manual', () => {
    expect(normalizeStoredFlyerAeSource({ source: 'self', values })).toEqual(defaultFlyerAeSource())
    expect(normalizeStoredFlyerAeSource({ source: 'manual', aeEmail: 'x@y.z', values })).toEqual({
      source: 'manual',
      aeEmail: '',
      values
    })
  })
})

describe('flyerAeSourceEqual', () => {
  it('compares source, AE and every value', () => {
    const a = { source: 'ae' as const, aeEmail: 'dana@acme.com', values }
    expect(flyerAeSourceEqual(a, { ...a, values: { ...values } })).toBe(true)
    expect(flyerAeSourceEqual(a, { ...a, values: { ...values, phone: '' } })).toBe(false)
  })
})

describe('describeFlyerAeSource', () => {
  it('labels whose info a version prints', () => {
    expect(describeFlyerAeSource(defaultFlyerAeSource())).toBe('Whoever prints it')
    expect(describeFlyerAeSource({ source: 'ae', aeEmail: 'dana@acme.com', values })).toBe('Dana Lee')
    expect(
      describeFlyerAeSource({ source: 'manual', aeEmail: '', values: { name: '', phone: '1', email: '', nmls: '' } })
    ).toBe('Type it in')
  })
})
