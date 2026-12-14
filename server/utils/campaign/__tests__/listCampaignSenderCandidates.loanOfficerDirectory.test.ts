import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listCampaignSenderCandidates } from '../listCampaignSenderCandidates'

vi.mock('@server/utils/auth/marketingAudienceFromAuth', () => ({
  marketingAudienceOwnerEmailsFromAuth: () => null
}))

vi.mock('@server/utils/emailMerge/tenantUserFromAuth', () => ({
  tenantUserFieldsFromAuth: () => ({
    email: 'marketing.user@zanecoder.com',
    firstName: 'Marketing',
    lastName: 'User'
  })
}))

vi.mock('@server/tenant/registry-auth', async () => {
  const actual = await vi.importActual<typeof import('@server/tenant/registry-auth')>(
    '@server/tenant/registry-auth'
  )
  return {
    ...actual,
    tenantUserEmailFromAuth: () => 'marketing.user@zanecoder.com'
  }
})

describe('listCampaignSenderCandidates + LoanOfficerDirectory', () => {
  const loEmail = 'k.gopalakrishnan@sistarmortgage.com'

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('returns Retail directory LOs even when they own no contacts', async () => {
    const find = vi.fn(() => ({
      select: () => ({
        sort: () => ({
          limit: () => ({
            lean: async () => [
              {
                email: loEmail,
                firstName: 'Kamala',
                lastName: 'Gopalakrishnan',
                displayName: 'Kamala Gopalakrishnan'
              }
            ]
          })
        })
      })
    }))
    const aggregate = vi.fn(async () => [])
    const contactFind = vi.fn(() => ({
      select: () => ({
        lean: async () => []
      })
    }))

    const candidates = await listCampaignSenderCandidates(
      { aggregate, find: contactFind } as never,
      { dbName: 'test' } as never,
      {
        q: loEmail,
        limit: 12,
        LoanOfficerDirectory: { find } as never
      }
    )

    expect(candidates).toHaveLength(1)
    expect(candidates[0]).toMatchObject({
      email: loEmail,
      firstName: 'Kamala',
      lastName: 'Gopalakrishnan',
      displayName: 'Kamala Gopalakrishnan'
    })
    expect(aggregate).toHaveBeenCalled()
  })

  it('falls back to contact owners when the directory has no match', async () => {
    const find = vi.fn(() => ({
      select: () => ({
        sort: () => ({
          limit: () => ({
            lean: async () => []
          })
        })
      })
    }))
    const aggregate = vi.fn(async () => [
      {
        _id: 'owner@example.com',
        firstName: 'Own',
        lastName: 'Er',
        avatarUrl: ''
      }
    ])
    const contactFind = vi.fn(() => ({
      select: () => ({
        lean: async () => []
      })
    }))

    const candidates = await listCampaignSenderCandidates(
      { aggregate, find: contactFind } as never,
      { dbName: 'test' } as never,
      {
        q: 'owner@example.com',
        LoanOfficerDirectory: { find } as never
      }
    )

    expect(candidates).toEqual([
      expect.objectContaining({
        email: 'owner@example.com',
        displayName: 'Own Er'
      })
    ])
  })
})
