import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@server/utils/auth/marketingAudienceFromAuth', () => ({
  marketingAudienceOwnerEmailsFromAuth: vi.fn()
}))

vi.mock('@server/utils/campaign/listCampaignSenderCandidates', () => ({
  displayNameFromParts: (first: string, last: string, email: string) =>
    `${first} ${last}`.trim() || email,
  listCampaignSenderCandidates: vi.fn(),
  isAllowedSelectedCampaignSenderEmail: vi.fn()
}))

import { marketingAudienceOwnerEmailsFromAuth } from '@server/utils/auth/marketingAudienceFromAuth'
import {
  isAllowedSelectedCampaignSenderEmail,
  listCampaignSenderCandidates
} from '@server/utils/campaign/listCampaignSenderCandidates'
import {
  isAllowedAudienceLoanOfficerEmail,
  listAudienceLoanOfficers
} from '../listAudienceLoanOfficers'

describe('listAudienceLoanOfficers', () => {
  const auth = { kind: 'registered_tenant', dbName: 'test' } as never

  beforeEach(() => {
    vi.mocked(marketingAudienceOwnerEmailsFromAuth).mockReturnValue(null)
    vi.mocked(listCampaignSenderCandidates).mockReset()
    vi.mocked(isAllowedSelectedCampaignSenderEmail).mockReset()
  })

  it('returns synced directory rows including multi-role LOs with no owned contacts', async () => {
    const find = vi.fn(() => ({
      select: () => ({
        sort: () => ({
          limit: () => ({
            lean: async () => [
              {
                email: 'multi@example.com',
                firstName: 'Multi',
                lastName: 'Role',
                displayName: 'Multi Role'
              },
              {
                email: 'solo@example.com',
                firstName: 'Solo',
                lastName: 'Lo',
                displayName: 'Solo Lo'
              }
            ]
          })
        })
      })
    }))

    const rows = await listAudienceLoanOfficers(
      { find } as never,
      {} as never,
      auth,
      { limit: 50 }
    )

    expect(rows).toEqual([
      { email: 'multi@example.com', name: 'Multi Role' },
      { email: 'solo@example.com', name: 'Solo Lo' }
    ])
    expect(listCampaignSenderCandidates).not.toHaveBeenCalled()
  })

  it('falls back to contact owners when the directory is empty', async () => {
    const find = vi.fn(() => ({
      select: () => ({
        sort: () => ({
          limit: () => ({
            lean: async () => []
          })
        })
      })
    }))
    vi.mocked(listCampaignSenderCandidates).mockResolvedValue([
      {
        email: 'owner@example.com',
        firstName: 'Own',
        lastName: 'Er',
        displayName: 'Own Er',
        avatarUrl: ''
      }
    ])

    const rows = await listAudienceLoanOfficers(
      { find } as never,
      {} as never,
      auth,
      { q: 'own' }
    )

    expect(rows).toEqual([{ email: 'owner@example.com', name: 'Own Er' }])
    expect(listCampaignSenderCandidates).toHaveBeenCalled()
  })
})

describe('isAllowedAudienceLoanOfficerEmail', () => {
  const auth = { kind: 'registered_tenant', dbName: 'test' } as never

  beforeEach(() => {
    vi.mocked(marketingAudienceOwnerEmailsFromAuth).mockReturnValue(null)
    vi.mocked(isAllowedSelectedCampaignSenderEmail).mockReset()
  })

  it('allows directory emails even when they own no contacts', async () => {
    const exists = vi.fn(async () => ({ _id: '1' }))
    const ok = await isAllowedAudienceLoanOfficerEmail(
      { exists } as never,
      {} as never,
      auth,
      'multi@example.com'
    )
    expect(ok).toBe(true)
    expect(isAllowedSelectedCampaignSenderEmail).not.toHaveBeenCalled()
  })
})
