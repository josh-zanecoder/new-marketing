import { describe, expect, it } from 'vitest'
import { resolveFlyerAeValuesFromAuth } from '../resolveFlyerAeValues'

describe('resolveFlyerAeValuesFromAuth', () => {
  it('maps the signed-in CRM user to name / phone / email', () => {
    expect(
      resolveFlyerAeValuesFromAuth({
        type: 'tenantApiKey',
        role: 'tenant',
        tenantName: 'fcl',
        dbName: 'tenant_fcl',
        tenantUserEmail: 'Lane.Thompson@fcltpo.com',
        tenantUserFirstName: 'Lane',
        tenantUserLastName: 'Thompson',
        tenantUserPhone: '5550101234'
      })
    ).toEqual({
      name: 'Lane Thompson',
      phone: '(555) 010-1234',
      email: 'lane.thompson@fcltpo.com',
      nmls: ''
    })
  })

  it('prints the handoff NMLS id as "NMLS #id"', () => {
    expect(
      resolveFlyerAeValuesFromAuth({
        type: 'tenantApiKey',
        role: 'tenant',
        tenantName: 'fcl',
        dbName: 'tenant_fcl',
        tenantUserNmls: '123456'
      }).nmls
    ).toBe('NMLS #123456')
  })

  it('returns empty strings when the session has no profile', () => {
    expect(
      resolveFlyerAeValuesFromAuth({
        type: 'tenantApiKey',
        role: 'tenant',
        tenantName: 'fcl',
        dbName: 'tenant_fcl'
      })
    ).toEqual({ name: '', phone: '', email: '', nmls: '' })
  })
})
