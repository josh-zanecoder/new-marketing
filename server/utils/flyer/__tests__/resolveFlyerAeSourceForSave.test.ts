import { describe, expect, it } from 'vitest'
import { resolveFlyerAeSourceForSave } from '../resolveFlyerAeSourceForSave'

const auth = {
  type: 'tenantApiKey',
  role: 'tenant',
  tenantName: 'fcl',
  dbName: 'tenant_fcl',
  tenantUserEmail: 'me@acme.com',
  tenantUserFirstName: 'Me',
  tenantUserLastName: 'Myself',
  tenantUserPhone: '555-0000',
  handoffAes: [
    { email: 'dana@acme.com', name: 'Dana Lee', phone: '5550101234', nmls: '' },
    { email: 'sam@acme.com', name: '', phone: '', nmls: '' }
  ]
}

const empty = { name: '', phone: '', email: '', nmls: '' }

describe('resolveFlyerAeSourceForSave', () => {
  it('stores "whoever prints it" without values', () => {
    expect(resolveFlyerAeSourceForSave({ auth, request: { source: 'self' } })).toEqual({
      source: 'self',
      aeEmail: '',
      values: empty
    })
  })

  it('captures a picked AE from the handoff list', () => {
    expect(
      resolveFlyerAeSourceForSave({ auth, request: { source: 'ae', aeEmail: 'dana@acme.com' } })
    ).toEqual({
      source: 'ae',
      aeEmail: 'dana@acme.com',
      values: { name: 'Dana Lee', phone: '(555) 010-1234', email: 'dana@acme.com', nmls: '' }
    })
  })

  it('derives the name from the email when the handoff entry has none', () => {
    expect(
      resolveFlyerAeSourceForSave({ auth, request: { source: 'ae', aeEmail: 'sam@acme.com' } })
    ).toEqual({ source: 'ae', aeEmail: 'sam@acme.com', values: { name: 'Sam', phone: '', email: 'sam@acme.com', nmls: '' } })
  })

  it('rejects an AE outside the handoff list with 404', () => {
    expect(() =>
      resolveFlyerAeSourceForSave({ auth, request: { source: 'ae', aeEmail: 'stranger@other.com' } })
    ).toThrow(expect.objectContaining({ statusCode: 404 }))
  })

  it('keeps typed values as given', () => {
    const values = { name: 'Pat', phone: '', email: 'pat@acme.com', nmls: '' }
    expect(resolveFlyerAeSourceForSave({ auth, request: { source: 'manual', values } })).toEqual({
      source: 'manual',
      aeEmail: '',
      values
    })
  })
})
