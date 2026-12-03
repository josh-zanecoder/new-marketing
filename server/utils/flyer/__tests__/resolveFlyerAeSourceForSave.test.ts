import type { Model } from 'mongoose'
import { describe, expect, it, vi } from 'vitest'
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
  contactOwnerScope: ['dana@acme.com']
}

const empty = { name: '', phone: '', email: '' }

function contactModel(rows: unknown[]) {
  const aggregate = vi.fn().mockResolvedValue(rows)
  return { Contact: { aggregate } as unknown as Model<unknown>, aggregate }
}

describe('resolveFlyerAeSourceForSave', () => {
  it('stores "whoever prints it" without values or a contact lookup', async () => {
    const { Contact, aggregate } = contactModel([])
    await expect(
      resolveFlyerAeSourceForSave({ auth, Contact, request: { source: 'self' } })
    ).resolves.toEqual({ source: 'self', aeEmail: '', values: empty })
    expect(aggregate).not.toHaveBeenCalled()
  })

  it('captures a picked AE looked up inside the saver scope', async () => {
    const { Contact, aggregate } = contactModel([
      { _id: 'dana@acme.com', firstName: 'Dana', lastName: 'Lee', phone: '5550101234' }
    ])
    await expect(
      resolveFlyerAeSourceForSave({
        auth,
        Contact,
        request: { source: 'ae', aeEmail: 'dana@acme.com' }
      })
    ).resolves.toEqual({
      source: 'ae',
      aeEmail: 'dana@acme.com',
      values: { name: 'Dana Lee', phone: '(555) 010-1234', email: 'dana@acme.com' }
    })

    const [pipeline] = aggregate.mock.calls[0] as [Array<Record<string, unknown>>]
    expect(JSON.stringify(pipeline[0])).toContain('dana@acme.com')
  })

  it('rejects an AE outside the saver scope with 404', async () => {
    const { Contact } = contactModel([])
    await expect(
      resolveFlyerAeSourceForSave({
        auth,
        Contact,
        request: { source: 'ae', aeEmail: 'stranger@other.com' }
      })
    ).rejects.toMatchObject({ statusCode: 404 })
  })

  it('keeps typed values as given', async () => {
    const { Contact } = contactModel([])
    const values = { name: 'Pat', phone: '', email: 'pat@acme.com' }
    await expect(
      resolveFlyerAeSourceForSave({ auth, Contact, request: { source: 'manual', values } })
    ).resolves.toEqual({ source: 'manual', aeEmail: '', values })
  })
})
