/* eslint-disable import/first -- vi.mock must precede the imports it replaces */
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, unknown>

const state = {
  rules: [] as Doc[],
  contacts: [] as Doc[],
  campaigns: [] as Doc[],
  /** The campaign's own recipient list (what the Send button uses). */
  listed: [] as Doc[],
  /** The send ledger. Status automation must never create rows here. */
  ledger: [] as Doc[]
}

/** Small Mongo-style matcher: equality, $in, $ne, $gt, $gte and $and (what the reconcile query uses). */
function matchesField(value: unknown, cond: unknown): boolean {
  if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
    const ops = cond as Doc
    return Object.entries(ops).every(([op, arg]) => {
      if (op === '$in') return (arg as unknown[]).map(String).includes(String(value))
      if (op === '$ne') return value !== arg
      if (op === '$gt') return value !== undefined && String(value) > String(arg)
      if (op === '$gte') {
        if (value === undefined || value === null) return false
        return new Date(value as Date).getTime() >= new Date(arg as Date).getTime()
      }
      return false
    })
  }
  if (cond === null) return value === null || value === undefined
  return String(value) === String(cond)
}
function matches(doc: Doc, filter: Doc): boolean {
  return Object.entries(filter).every(([key, cond]) => {
    if (key === '$and') return (cond as Doc[]).every((f) => matches(doc, f))
    return matchesField(doc[key], cond)
  })
}
const chain = <T>(value: T) => {
  const c = {
    select: () => c,
    sort: () => c,
    limit: (n: number) => chain(Array.isArray(value) ? (value.slice(0, n) as T) : value),
    lean: async () => value
  }
  return c
}

const ruleUpdate = vi.fn(async (..._args: unknown[]) => ({ modifiedCount: 1 }))
let contactFinds = 0
const BAD_CAMPAIGN = 'f'.repeat(24)

const models = {
  Contact: {
    find: (filter: Doc) => {
      contactFinds++
      return chain(
        state.contacts
          .filter((c) => matches(c, filter))
          .sort((a, b) => String(a._id).localeCompare(String(b._id)))
      )
    }
  },
  Campaign: {
    findById: (id: string) => {
      if (id === BAD_CAMPAIGN) throw new Error('campaign lookup exploded')
      return chain(state.campaigns.find((c) => String(c._id) === String(id)) ?? null)
    }
  },
  ManualRecipient: {
    find: (filter: Doc) => chain(state.listed.filter((r) => matches(r, filter))),
    insertMany: async (rows: Doc[]) => {
      for (const r of rows) state.listed.push({ ...r, _id: `rcpt_${state.listed.length + 1}` })
      return rows
    }
  },
  CampaignRecipient: {
    insertMany: async (rows: Doc[]) => {
      state.ledger.push(...rows)
      return rows
    }
  },
  CampaignStatusRule: { updateOne: ruleUpdate },
  CampaignStatusRuleOptOut: { find: () => chain([]) }
}

vi.mock('@server/models/tenant/tenantClientModels', () => ({ getTenantClientModels: () => models }))
vi.mock('@server/utils/campaignStatusRules/statusCampaignRulesFeature', () => ({
  isStatusCampaignRulesActiveForConnection: async () => true
}))
vi.mock('@server/utils/campaignStatusRules/statusRuleLoader', () => ({
  loadEnabledStatusRules: async () => state.rules
}))
vi.mock('../send-campaign.service', () => ({
  finalizeCampaignSendIfComplete: async () => ({ finalized: false })
}))

import { reconcileStatusRulesForConnection } from '../campaignStatusRules.service'

const CAMPAIGN_ID = 'a'.repeat(24)
const conn = { db: { databaseName: 'tenant_db' }, name: 'tenant_db' } as never

/** The 6 borrowers already in "Lead New" before anybody created the rule. */
function sixExistingLeads(over: Doc = {}): Doc[] {
  return Array.from({ length: 6 }, (_, i) => ({
    _id: String(i + 1).padStart(24, '0'),
    email: `lead${i + 1}@mailinator.com`,
    loanStatus: 'Lead New',
    loanStatusKey: 'lead new',
    loanStatusChangedAt: new Date('2026-11-10T00:00:00.000Z'),
    isUnsubscribe: false,
    deletedAt: null,
    metadata: {},
    ...over
  }))
}

function newLeadRule(over: Doc = {}): Doc {
  return {
    id: 'rule-new-lead',
    name: 'Lead New → For Leads New',
    kind: 'enroll',
    enabled: true,
    statuses: ['status:lead new'],
    campaignId: CAMPAIGN_ID,
    includeExisting: false,
    // The rule was created (turned on) today, AFTER the 6 leads got their status.
    enabledAt: new Date('2026-11-30T14:00:00.000Z'),
    contactOwnerEmails: [],
    ...over
  }
}

beforeEach(() => {
  state.campaigns = [
    {
      _id: CAMPAIGN_ID,
      name: 'For Leads New',
      status: 'Draft',
      recipientsType: 'manual'
    }
  ]
  state.contacts = sixExistingLeads()
  state.listed = []
  state.ledger = []
  contactFinds = 0
  ruleUpdate.mockClear()
})

describe('6 contacts already in Lead New, then a status rule is created for that campaign', () => {
  it('REPLICATED: a rule that only reacts to new changes enrolls none of the 6', async () => {
    state.rules = [newLeadRule({ includeExisting: false })]

    const result = await reconcileStatusRulesForConnection(conn)

    expect(result.enrolled).toBe(0)
    expect(state.listed).toHaveLength(0)
    expect(state.campaigns[0]!.status).toBe('Draft')
  })

  it('also skips contacts synced before status-change times existed (no loanStatusChangedAt)', async () => {
    state.contacts = sixExistingLeads({ loanStatusChangedAt: undefined })
    state.rules = [newLeadRule({ includeExisting: false })]

    const result = await reconcileStatusRulesForConnection(conn)

    expect(result.enrolled).toBe(0)
  })

  it('a rule that includes existing contacts adds all 6 to the campaign right away, without sending', async () => {
    state.rules = [newLeadRule({ includeExisting: true })]

    const result = await reconcileStatusRulesForConnection(conn)

    expect(result.enrolled).toBe(6)
    expect(state.listed.map((r) => String(r.contact)).sort()).toEqual(
      sixExistingLeads().map((c) => String(c._id))
    )
    expect(state.listed.every((r) => String(r.campaign) === CAMPAIGN_ID)).toBe(true)
    // The owner sends it by hand: the campaign stays a Draft and nothing is queued.
    expect(state.campaigns[0]!.status).toBe('Draft')
    expect(state.ledger).toHaveLength(0)
  })

  it('includes legacy contacts with no status-change time when the rule includes existing', async () => {
    state.contacts = sixExistingLeads({ loanStatusChangedAt: undefined })
    state.rules = [newLeadRule({ includeExisting: true })]

    const result = await reconcileStatusRulesForConnection(conn)

    expect(result.enrolled).toBe(6)
  })

  it('does not enroll unsubscribed contacts, even when including existing', async () => {
    state.contacts = [
      ...sixExistingLeads().slice(0, 5),
      ...sixExistingLeads({ isUnsubscribe: true }).slice(5)
    ]
    state.rules = [newLeadRule({ includeExisting: true })]

    const result = await reconcileStatusRulesForConnection(conn)

    expect(result.enrolled).toBe(5)
    expect(state.listed.map((r) => String(r.contact))).not.toContain(String(sixExistingLeads()[5]!._id))
  })
})

describe('running the sync again', () => {
  it('does not list anybody twice and does not add to a campaign that is no longer a Draft', async () => {
    state.rules = [newLeadRule({ includeExisting: true })]
    await reconcileStatusRulesForConnection(conn)
    const again = await reconcileStatusRulesForConnection(conn)
    expect(again.enrolled).toBe(0)
    expect(state.listed).toHaveLength(6)

    state.listed = []
    state.campaigns[0]!.status = 'Sent'
    const afterSend = await reconcileStatusRulesForConnection(conn)
    expect(afterSend.enrolled).toBe(0)
    expect(state.listed).toHaveLength(0)
  })
})

describe('one broken rule never stops the others', () => {
  it('records the error on the failing rule, counts it, and still runs the next rule', async () => {
    state.rules = [
      newLeadRule({ id: 'rule-bad', campaignId: BAD_CAMPAIGN, includeExisting: true }),
      newLeadRule({ id: 'rule-good', includeExisting: true })
    ]

    const result = await reconcileStatusRulesForConnection(conn)

    expect(result.failed).toBe(1)
    expect(result.enrolled).toBe(6)
    expect(ruleUpdate).toHaveBeenCalledWith(
      { _id: 'rule-bad' },
      { $set: expect.objectContaining({ lastError: 'campaign lookup exploded' }) }
    )
  })

  it('does not page through contacts for a campaign that can no longer take people', async () => {
    state.campaigns[0]!.status = 'Sent'
    state.rules = [newLeadRule({ includeExisting: true })]

    await reconcileStatusRulesForConnection(conn)

    expect(contactFinds).toBe(0)
    expect(ruleUpdate).toHaveBeenCalledWith(
      { _id: 'rule-new-lead' },
      { $set: expect.objectContaining({ lastError: expect.stringContaining('Sent') }) }
    )
  })

  it('can run only the rules it is asked to (a freshly saved rule)', async () => {
    state.rules = [
      newLeadRule({ id: 'rule-bad', campaignId: BAD_CAMPAIGN, includeExisting: true }),
      newLeadRule({ id: 'rule-good', includeExisting: true })
    ]

    const result = await reconcileStatusRulesForConnection(conn, { ruleIds: ['rule-good'] })

    expect(result).toMatchObject({ enrolled: 6, failed: 0 })
  })
})
