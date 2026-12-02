import { describe, expect, it } from 'vitest'
import {
  assertRecipientListHasContactAccess,
  recipientListMembershipOwnerEmailsFromAuth,
  recipientListMembershipScopeFromAuth
} from '../recipientListScope'

const base = { type: 'tenantApiKey', role: 'tenant', tenantName: 't', dbName: 'db' }

describe('recipientListMembershipScopeFromAuth', () => {
  it('Firebase / non API-key sessions are tenant-wide', () => {
    expect(recipientListMembershipScopeFromAuth({ role: 'tenant', dbName: 'db' })).toBe('tenant')
    expect(recipientListMembershipOwnerEmailsFromAuth({ role: 'tenant', dbName: 'db' })).toEqual([])
  })

  describe('loan-officer lists permission OFF (classic handoff, behaviour unchanged)', () => {
    it('tenant-wide session is tenant', () => {
      expect(recipientListMembershipScopeFromAuth({ ...base, tenantWideContacts: true })).toBe('tenant')
    })

    it('a session with an owner scope is limited to those owners', () => {
      const auth = { ...base, contactOwnerScope: ['A@x.com', 'a@x.com', ' b@x.com '] }
      expect(recipientListMembershipScopeFromAuth(auth)).toBe('owner_emails')
      expect(recipientListMembershipOwnerEmailsFromAuth(auth)).toEqual(['a@x.com', 'b@x.com'])
    })

    it('a server-side API key with no scope stays tenant', () => {
      expect(recipientListMembershipScopeFromAuth(base)).toBe('tenant')
    })
  })

  describe('loan-officer lists permission ON', () => {
    const on = { ...base, allowTenantLoRecipientLists: true as const }

    it('a loan officer is limited to themselves even if the session is marked tenant-wide', () => {
      const auth = {
        ...on,
        tenantUserRole: 'Loan Officer',
        tenantWideContacts: true,
        tenantUserEmail: 'Lo@Bank.com'
      }
      expect(recipientListMembershipScopeFromAuth(auth)).toBe('owner_emails')
      expect(recipientListMembershipOwnerEmailsFromAuth(auth)).toEqual(['lo@bank.com'])
    })

    it('an operations manager stays tenant-wide', () => {
      const auth = { ...on, tenantUserRole: 'Operations Manager', tenantWideContacts: true }
      expect(recipientListMembershipScopeFromAuth(auth)).toBe('tenant')
    })

    it('a loan officer with no email has no access (empty owner list, never everybody)', () => {
      const auth = { ...on, tenantUserRole: 'LO' }
      expect(recipientListMembershipScopeFromAuth(auth)).toBe('owner_emails')
      expect(recipientListMembershipOwnerEmailsFromAuth(auth)).toEqual([])
    })
  })
})

describe('assertRecipientListHasContactAccess', () => {
  it('refuses an owner-limited list with no owners', () => {
    expect(() =>
      assertRecipientListHasContactAccess({ membershipScope: 'owner_emails', membershipOwnerEmails: [] })
    ).toThrow(/no contacts assigned/)
  })

  it('allows owner lists with owners and tenant lists', () => {
    expect(() =>
      assertRecipientListHasContactAccess({ membershipScope: 'owner_emails', membershipOwnerEmails: ['a@x.com'] })
    ).not.toThrow()
    expect(() =>
      assertRecipientListHasContactAccess({ membershipScope: 'tenant', membershipOwnerEmails: [] })
    ).not.toThrow()
  })
})
