import { describe, expect, it } from 'vitest'
import { statusRuleVisibilityFilter } from '../statusRuleApi'

describe('statusRuleVisibilityFilter', () => {
  it('returns {} for tenant-wide sessions', () => {
    expect(
      statusRuleVisibilityFilter({
        type: 'tenantApiKey',
        role: 'tenant',
        dbName: 'marketing_db',
        tenantWideContacts: true
      })
    ).toEqual({})
  })

  it('uses tenantUserEmail for browser-handoff sessions without tenantUserId', () => {
    const filter = statusRuleVisibilityFilter({
      type: 'tenantApiKey',
      role: 'tenant',
      dbName: 'marketing_db',
      tenantWideContacts: false,
      tenantUserEmail: 'John@Broker.com',
      contactOwnerScope: ['john@broker.com']
    })
    expect(filter).toEqual({
      $or: [
        { createdBy: 'john@broker.com' },
        { createdBy: { $in: ['', null] }, contactOwnerEmails: { $in: ['john@broker.com'] } }
      ]
    })
  })

  it('falls back to contactOwnerEmails when neither user id nor email is present', () => {
    const filter = statusRuleVisibilityFilter({
      type: 'tenantApiKey',
      role: 'tenant',
      dbName: 'marketing_db',
      tenantWideContacts: false,
      contactOwnerScope: ['lo@broker.com']
    })
    expect(filter).toEqual({ contactOwnerEmails: { $in: ['lo@broker.com'] } })
  })

  it('returns an empty-match filter when scoped with no identity and no owner scope', () => {
    const filter = statusRuleVisibilityFilter({
      type: 'tenantApiKey',
      role: 'tenant',
      dbName: 'marketing_db',
      tenantWideContacts: false,
      contactOwnerScope: []
    })
    expect(filter).toEqual({ _id: { $in: [] } })
  })
})
