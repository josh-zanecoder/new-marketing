import type { Connection } from 'mongoose'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { assertRecipientListVisible } from '@server/utils/recipient/assertRecipientListVisible'
import { resolveRecipientListEmails } from '@server/utils/recipient/resolveRecipientListEmails'
import {
  FLYER_SHARE_MAX_LISTS,
  FLYER_SHARE_MAX_RECIPIENTS,
  FLYER_SHARE_NO_CONTACTS_MESSAGE,
  FLYER_SHARE_TOO_MANY_LISTS_MESSAGE,
  FLYER_SHARE_TOO_MANY_RECIPIENTS_MESSAGE
} from '~~/shared/constants/flyerShareCopy'
import { resolveFlyerShareRecipientEmails } from '../resolveFlyerShareRecipientEmails'

vi.mock('@server/models/tenant/tenantClientModels', () => ({ getTenantClientModels: vi.fn() }))
vi.mock('@server/utils/recipient/assertRecipientListVisible', () => ({
  assertRecipientListVisible: vi.fn()
}))
vi.mock('@server/utils/recipient/resolveRecipientListEmails', () => ({
  resolveRecipientListEmails: vi.fn()
}))

const conn = {} as Connection
const CONTACT_ID = '507f1f77bcf86cd799439011'
const LIST_ID = '507f1f77bcf86cd799439022'

function objectId(n: number): string {
  return n.toString(16).padStart(24, '0')
}

function mockContacts(emails: string[]) {
  const lean = vi.fn(async () => emails.map((email) => ({ email })))
  vi.mocked(getTenantClientModels).mockReturnValue({
    Contact: { find: vi.fn(() => ({ select: () => ({ lean }) })) }
  } as unknown as ReturnType<typeof getTenantClientModels>)
}

describe('resolveFlyerShareRecipientEmails', () => {
  beforeEach(() => {
    vi.mocked(assertRecipientListVisible).mockReset()
    vi.mocked(resolveRecipientListEmails).mockReset()
    mockContacts([])
  })

  it('merges picked contacts with list members, deduped by email', async () => {
    mockContacts(['Ann@Example.com'])
    vi.mocked(resolveRecipientListEmails).mockResolvedValue(['ann@example.com', 'bob@example.com'])

    const emails = await resolveFlyerShareRecipientEmails(conn, {}, {
      contactIds: [CONTACT_ID],
      recipientListIds: [LIST_ID]
    })

    expect(emails).toEqual(['ann@example.com', 'bob@example.com'])
    expect(assertRecipientListVisible).toHaveBeenCalledWith(conn, LIST_ID, {})
  })

  it('shares with a recipient list alone', async () => {
    vi.mocked(resolveRecipientListEmails).mockResolvedValue(['bob@example.com'])
    await expect(
      resolveFlyerShareRecipientEmails(conn, {}, { contactIds: [], recipientListIds: [LIST_ID] })
    ).resolves.toEqual(['bob@example.com'])
  })

  it('rejects an empty selection', async () => {
    await expect(
      resolveFlyerShareRecipientEmails(conn, {}, { contactIds: [], recipientListIds: ['bad'] })
    ).rejects.toMatchObject({ message: FLYER_SHARE_NO_CONTACTS_MESSAGE })
  })

  it('rejects lists the session cannot see', async () => {
    vi.mocked(assertRecipientListVisible).mockRejectedValue(new Error('Recipient list not found'))
    await expect(
      resolveFlyerShareRecipientEmails(conn, {}, { contactIds: [], recipientListIds: [LIST_ID] })
    ).rejects.toThrow('Recipient list not found')
    expect(resolveRecipientListEmails).not.toHaveBeenCalled()
  })

  it('caps the number of lists', async () => {
    const ids = Array.from({ length: FLYER_SHARE_MAX_LISTS + 1 }, (_, i) => objectId(i + 1))
    await expect(
      resolveFlyerShareRecipientEmails(conn, {}, { contactIds: [], recipientListIds: ids })
    ).rejects.toMatchObject({ message: FLYER_SHARE_TOO_MANY_LISTS_MESSAGE })
  })

  it('caps the total number of recipients', async () => {
    vi.mocked(resolveRecipientListEmails).mockResolvedValue(
      Array.from({ length: FLYER_SHARE_MAX_RECIPIENTS + 1 }, (_, i) => `u${i}@example.com`)
    )
    await expect(
      resolveFlyerShareRecipientEmails(conn, {}, { contactIds: [], recipientListIds: [LIST_ID] })
    ).rejects.toMatchObject({ message: FLYER_SHARE_TOO_MANY_RECIPIENTS_MESSAGE })
  })
})
