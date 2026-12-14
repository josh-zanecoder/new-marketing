import { describe, expect, it } from 'vitest'
import {
  canEditEmailTemplate,
  canWriteEmailTemplate,
  emailTemplateOwnershipFromAuth,
  mergeEmailTemplateVisibilityFilter
} from '@server/utils/emailTemplate/emailTemplateOwnership'

const aeAuth = {
  type: 'tenantApiKey',
  role: 'tenant',
  dbName: 'forge_capital_lending_db',
  tenantName: 'Forge',
  tenantUserEmail: 'LThompson@myfcltpo.com',
  contactOwnerScope: ['lthompson@myfcltpo.com']
}

const tenantWideAuth = {
  ...aeAuth,
  tenantUserEmail: 'admin@myfcltpo.com',
  tenantWideContacts: true,
  contactOwnerScope: []
}

const emptyScopeAuth = { ...aeAuth, contactOwnerScope: [] }

describe('emailTemplateOwnershipFromAuth', () => {
  it('stamps the AE as owner for owner-scoped sessions', () => {
    expect(emailTemplateOwnershipFromAuth(aeAuth).metadata).toEqual({
      ownerEmail: 'lthompson@myfcltpo.com'
    })
  })

  it('creates shared templates for tenant-wide sessions', () => {
    expect(emailTemplateOwnershipFromAuth(tenantWideAuth).metadata).toBeUndefined()
  })

  it('creates shared templates for non API-key sessions', () => {
    expect(emailTemplateOwnershipFromAuth({ role: 'tenant', dbName: 'x' })).toEqual({})
  })
})

describe('mergeEmailTemplateVisibilityFilter', () => {
  const base = { saveToLibrary: { $ne: false } }

  it('is unfiltered for tenant-wide sessions', () => {
    expect(mergeEmailTemplateVisibilityFilter(base, tenantWideAuth)).toBe(base)
  })

  it('is unfiltered for non API-key sessions', () => {
    expect(mergeEmailTemplateVisibilityFilter(base, { role: 'tenant', dbName: 'x' })).toBe(base)
  })

  it('includes shared templates plus own for owner-scoped sessions', () => {
    expect(mergeEmailTemplateVisibilityFilter(base, aeAuth)).toEqual({
      $and: [
        base,
        {
          $or: [
            { 'metadata.ownerEmail': { $exists: false } },
            { 'metadata.ownerEmail': null },
            { 'metadata.ownerEmail': '' },
            { 'metadata.ownerEmail': { $in: ['lthompson@myfcltpo.com'] } }
          ]
        }
      ]
    })
  })

  it('shows only shared templates for empty-scope sessions', () => {
    expect(mergeEmailTemplateVisibilityFilter(base, emptyScopeAuth)).toEqual({
      $and: [
        base,
        {
          $or: [
            { 'metadata.ownerEmail': { $exists: false } },
            { 'metadata.ownerEmail': null },
            { 'metadata.ownerEmail': '' }
          ]
        }
      ]
    })
  })
})

describe('canWriteEmailTemplate', () => {
  const own = { metadata: { ownerEmail: 'lthompson@myfcltpo.com' } }
  const other = { metadata: { ownerEmail: 'jsmith@myfcltpo.com' } }
  const shared = { metadata: {} }

  it('lets owner-scoped sessions write only their own templates', () => {
    expect(canWriteEmailTemplate(own, aeAuth)).toBe(true)
    expect(canWriteEmailTemplate(other, aeAuth)).toBe(false)
    expect(canWriteEmailTemplate(shared, aeAuth)).toBe(false)
    expect(canWriteEmailTemplate({}, aeAuth)).toBe(false)
  })

  it('lets tenant-wide sessions write any template', () => {
    expect(canWriteEmailTemplate(other, tenantWideAuth)).toBe(true)
    expect(canWriteEmailTemplate(shared, tenantWideAuth)).toBe(true)
  })

  it('rejects missing templates', () => {
    expect(canWriteEmailTemplate(null, tenantWideAuth)).toBe(false)
  })
})

describe('canEditEmailTemplate', () => {
  const shared = { metadata: {} }
  const own = { metadata: { ownerEmail: 'lthompson@myfcltpo.com' } }

  it('lets writable sessions edit when Admin only is off', () => {
    expect(canEditEmailTemplate(shared, { ...tenantWideAuth, tenantUserRole: 'Marketing' })).toBe(
      true
    )
    expect(canEditEmailTemplate(own, { ...aeAuth, tenantUserRole: 'Loan Officer' })).toBe(true)
  })

  it('lets an Admin role edit templates the session can write when Admin only is on', () => {
    expect(
      canEditEmailTemplate(shared, { ...tenantWideAuth, tenantUserRole: 'Admin' }, true)
    ).toBe(true)
    expect(
      canEditEmailTemplate(own, { ...aeAuth, tenantUserRole: 'administrator' }, true)
    ).toBe(true)
  })

  it('blocks non-admin CRM roles from editing when Admin only is on', () => {
    expect(
      canEditEmailTemplate(shared, { ...tenantWideAuth, tenantUserRole: 'Marketing' }, true)
    ).toBe(false)
    expect(canEditEmailTemplate(own, { ...aeAuth, tenantUserRole: 'Loan Officer' }, true)).toBe(
      false
    )
    expect(
      canEditEmailTemplate(
        shared,
        { ...tenantWideAuth, tenantUserRole: 'operations-manager' },
        true
      )
    ).toBe(false)
  })

  it('keeps ownership write access when the session has no CRM role', () => {
    expect(canEditEmailTemplate(shared, tenantWideAuth, true)).toBe(true)
    expect(canEditEmailTemplate(own, aeAuth, true)).toBe(true)
    expect(canEditEmailTemplate(shared, aeAuth, true)).toBe(false)
  })

  it('still requires write access for an Admin role', () => {
    expect(canEditEmailTemplate(shared, { ...aeAuth, tenantUserRole: 'Admin' }, true)).toBe(false)
    expect(canEditEmailTemplate(null, { ...tenantWideAuth, tenantUserRole: 'Admin' }, true)).toBe(
      false
    )
  })
})
