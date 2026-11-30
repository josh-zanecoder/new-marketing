/* eslint-disable import/first -- vi.mock must precede the imports it replaces */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = {
  active: true,
  rules: [] as Array<Record<string, unknown>>,
  contacts: [] as Array<Record<string, unknown>>
}

vi.mock('@server/models/tenant/tenantClientModels', () => ({
  getTenantClientModels: () => ({
    Contact: {
      find: (filter: { email: { $in: string[] } }) => ({
        select: () => ({
          lean: async () => state.contacts.filter((c) => filter.email.$in.includes(String(c.email)))
        })
      })
    }
  })
}))
vi.mock('../statusCampaignRulesFeature', () => ({
  isStatusCampaignRulesActiveForConnection: async () => state.active
}))
vi.mock('../statusRuleLoader', () => ({ loadEnabledStatusRules: async () => state.rules }))

import { findStatusExcludedEmails, isCampaignFedByStatusEnrollRule } from '../statusRuleExclusion'

const conn = { name: 'db' } as never
const CAMPAIGN = 'b'.repeat(24)
const exclude = {
  id: 'r',
  name: 'Pause during processing',
  kind: 'exclude',
  enabled: true,
  statuses: ['category:active_borrowers'],
  campaignScope: 'all',
  campaignIds: []
}

beforeEach(() => {
  state.active = true
  state.rules = [exclude]
  state.contacts = [
    { email: 'jane@x.com', loanStatusKey: 'processing', loanStatusUpdatedAt: new Date('2026-11-01'), metadata: {} },
    { email: 'lead@x.com', loanStatusKey: 'lead new', loanStatusUpdatedAt: new Date('2026-11-01'), metadata: {} }
  ]
})

describe('findStatusExcludedEmails (send-time guard)', () => {
  it('flags only the people whose CURRENT status is excluded', async () => {
    const out = await findStatusExcludedEmails(conn, CAMPAIGN, ['Jane@x.com', 'lead@x.com', 'none@x.com'])
    expect([...out.keys()]).toEqual(['jane@x.com'])
    expect(out.get('jane@x.com')).toBe('Pause during processing')
  })

  it('uses the newest status when one email is on several contacts', async () => {
    state.contacts = [
      { email: 'jane@x.com', loanStatusKey: 'processing', loanStatusUpdatedAt: new Date('2026-11-01'), metadata: {} },
      { email: 'jane@x.com', loanStatusKey: 'funded', loanStatusUpdatedAt: new Date('2026-11-20'), metadata: {} }
    ]
    expect((await findStatusExcludedEmails(conn, CAMPAIGN, ['jane@x.com'])).size).toBe(0)
  })

  it('returns nothing when the tenant feature is off, so other tenants are never affected', async () => {
    state.active = false
    expect((await findStatusExcludedEmails(conn, CAMPAIGN, ['jane@x.com'])).size).toBe(0)
  })

  it('returns nothing when there is no exclude rule', async () => {
    state.rules = []
    expect((await findStatusExcludedEmails(conn, CAMPAIGN, ['jane@x.com'])).size).toBe(0)
  })
})

describe('isCampaignFedByStatusEnrollRule', () => {
  it('is true only for a campaign an enabled enroll rule feeds, while the feature is on', async () => {
    state.rules = [{ id: 'e', name: 'n', kind: 'enroll', enabled: true, statuses: ['category:on_hold'], campaignId: CAMPAIGN }]
    expect(await isCampaignFedByStatusEnrollRule(conn, CAMPAIGN)).toBe(true)
    expect(await isCampaignFedByStatusEnrollRule(conn, 'c'.repeat(24))).toBe(false)
    state.active = false
    expect(await isCampaignFedByStatusEnrollRule(conn, CAMPAIGN)).toBe(false)
  })
})
