/* eslint-disable import/first -- imports must follow vi.mock() */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { advanced, collapse } = vi.hoisted(() => ({
  advanced: vi.fn(),
  collapse: vi.fn()
}))

vi.mock('@server/utils/recipient/advancedRecipientFilteringFeature', () => ({
  isAdvancedRecipientFilteringEnabledForConnection: advanced
}))
vi.mock('@server/utils/contact/collapseInboundContactsForTenant', () => ({
  collapseInboundContactsForTenant: collapse
}))
vi.mock('../tenantConnection', () => ({
  getTenantConnectionForInboundEvent: vi.fn(async () => ({ name: 'tenant_db' }))
}))
vi.mock('../../models/tenant/tenantClientModels', () => ({
  getTenantClientModels: vi.fn(() => ({ Contact: {} }))
}))
vi.mock('@server/utils/recipient/syncContactRecipientListMembership', () => ({
  syncContactRecipientListMembership: vi.fn(async () => undefined),
  rebuildAllNonStaticRecipientListsForTenant: vi.fn(async () => ({}))
}))
vi.mock('@server/services/campaignStatusRules.service', () => ({
  scheduleStatusRulesForContacts: vi.fn(),
  reconcileStatusRulesForConnection: vi.fn(async () => undefined)
}))
vi.mock('@server/utils/contact/contactTypeWrite', () => ({
  applyContactTypeFieldsToSetDoc: vi.fn(async () => undefined),
  normalizeContactTypeInput: vi.fn(() => [])
}))
vi.mock('@server/utils/contact/resolveDefaultContactTypeKey', () => ({
  resolveDefaultContactTypeKey: vi.fn(async () => 'borrower')
}))
vi.mock('@server/utils/contact/unsubscribeContactsOnBounce', () => ({
  unsubscribeContactsOnBounce: vi.fn()
}))

import {
  createContactFromCreatedEvent,
  updateContactFromUpdatedEvent,
  upsertContactsFromSyncSnapshot
} from './inboundContacts'

const corrected = {
  audienceOwnerId: 'lo-1',
  audienceOwnerEmail: 'lo@example.com',
  audienceOwnerFirstName: 'Lo',
  audienceOwnerLastName: 'Officer'
}

function event(metadata: Record<string, unknown>) {
  return {
    eventType: 'contact.created',
    tenantId: 't1',
    dBname: 'tenant_db',
    occurredAt: '2026-12-03T00:00:00.000Z',
    payload: {
      externalId: 'b-1',
      tenantId: 't1',
      dBname: 'tenant_db',
      email: 'Cust@Example.com',
      firstName: 'Cust',
      lastName: 'Omer',
      company: '',
      address: { street: '', city: '', state: '', county: '' },
      metadata
    }
  } as never
}

/** The metadata of the contact document the handler asked to write. */
function writtenMetadata(): Record<string, unknown> {
  const call = collapse.mock.calls.at(-1)?.[0] as {
    rows: Array<{ setDoc: { metadata: Record<string, unknown> } }>
  }
  return call.rows[0]!.setDoc.metadata
}

describe('inbound contact owner for Advanced Recipient Filtering tenants', () => {
  beforeEach(() => {
    advanced.mockReset()
    collapse.mockReset()
    collapse.mockResolvedValue({ keptIds: [], retiredIds: [] })
  })

  describe.each([
    ['created event', (m: Record<string, unknown>) => createContactFromCreatedEvent(event(m))],
    ['updated event', (m: Record<string, unknown>) => updateContactFromUpdatedEvent(event(m))]
  ])('%s', (_name, run) => {
    it('takes the corrected loan officer as owner when the permission is ON and there is no broker', async () => {
      advanced.mockResolvedValue(true)
      await run({ ...corrected })
      expect(writtenMetadata()).toMatchObject({
        ownerEmail: 'lo@example.com',
        ownerId: 'lo-1',
        ownerFirstName: 'Lo',
        ownerLastName: 'Officer'
      })
    })

    it('leaves the metadata exactly as sent when the permission is OFF', async () => {
      advanced.mockResolvedValue(false)
      await run({ ...corrected })
      const meta = writtenMetadata()
      expect(meta).not.toHaveProperty('ownerEmail')
      expect(meta).not.toHaveProperty('ownerId')
    })

    it('keeps the broker as owner even when the permission is ON', async () => {
      advanced.mockResolvedValue(true)
      await run({ ...corrected, ownerEmail: 'broker@example.com', ownerId: 'broker-1' })
      expect(writtenMetadata()).toMatchObject({ ownerEmail: 'broker@example.com', ownerId: 'broker-1' })
    })

    it('does not read the permission for an ordinary event with no corrected owner', async () => {
      await run({ ownerEmail: 'broker@example.com' })
      expect(advanced).not.toHaveBeenCalled()
      expect(writtenMetadata()).toMatchObject({ ownerEmail: 'broker@example.com' })
    })
  })

  describe('sync snapshot', () => {
    const snapshot = (metadata: Record<string, unknown>) =>
      upsertContactsFromSyncSnapshot({
        tenantId: 't1',
        dBname: 'tenant_db',
        occurredAt: '2026-12-03T00:00:00.000Z',
        contacts: [
          {
            externalId: 'b-1',
            email: 'cust@example.com',
            firstName: 'Cust',
            lastName: 'Omer',
            metadata
          } as never
        ]
      })

    it('promotes the corrected owner when the permission is ON', async () => {
      advanced.mockResolvedValue(true)
      await snapshot({ ...corrected })
      expect(writtenMetadata()).toMatchObject({ ownerEmail: 'lo@example.com', ownerId: 'lo-1' })
    })

    it('does not promote when the permission is OFF', async () => {
      advanced.mockResolvedValue(false)
      await snapshot({ ...corrected })
      expect(writtenMetadata()).not.toHaveProperty('ownerEmail')
    })

    it('keeps the broker when the permission is ON', async () => {
      advanced.mockResolvedValue(true)
      await snapshot({ ...corrected, ownerEmail: 'broker@example.com', ownerId: 'broker-1' })
      expect(writtenMetadata()).toMatchObject({ ownerEmail: 'broker@example.com', ownerId: 'broker-1' })
    })
  })
})
