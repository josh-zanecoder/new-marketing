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

const finalizeCampaignSendIfComplete = vi.fn(async () => ({ finalized: false }))

function matches(doc: Doc, filter: Doc): boolean {
  return Object.entries(filter).every(([key, cond]) => {
    const value = doc[key]
    if (cond && typeof cond === 'object' && '$in' in (cond as Doc)) {
      const list = ((cond as Doc).$in as unknown[]).map(String)
      return list.includes(String(value))
    }
    return String(value) === String(cond)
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

const models = {
  Contact: {
    findById: (id: string) =>
      chain(state.contacts.find((c) => String(c._id) === String(id)) ?? null)
  },
  Campaign: {
    findById: (id: string) =>
      chain(state.campaigns.find((c) => String(c._id) === String(id)) ?? null),
    find: (filter: Doc) => chain(state.campaigns.filter((c) => matches(c, filter)))
  },
  ManualRecipient: {
    find: (filter: Doc) => chain(state.listed.filter((r) => matches(r, filter))),
    insertMany: async (rows: Doc[]) => {
      for (const r of rows) state.listed.push({ ...r, _id: `mr_${state.listed.length + 1}` })
      return rows
    },
    deleteMany: async (filter: Doc) => {
      const before = state.listed.length
      state.listed = state.listed.filter((r) => !matches(r, filter))
      return { deletedCount: before - state.listed.length }
    }
  },
  CampaignRecipient: {
    insertMany: async (rows: Doc[]) => {
      state.ledger.push(...rows)
      return rows
    },
    updateMany: async () => ({ modifiedCount: 0 })
  },
  CampaignStatusRule: {
    updateOne: async () => ({ modifiedCount: 1 })
  },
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
  finalizeCampaignSendIfComplete: (...args: unknown[]) =>
    finalizeCampaignSendIfComplete(...(args as []))
}))

import { readInboundLoanStatusFields } from '@server/utils/contact/inboundLoanStatus'
import { planInboundContactCollapse } from '@server/utils/contact/collapseInboundContactsByEmail'
import {
  STATUS_RULE_STATUS_PREFIX,
  statusRuleCategoryToken
} from '~~/shared/campaignStatusRules'
import { applyStatusRulesForContact } from '../campaignStatusRules.service'

const OID = (ch: string) => ch.repeat(24)
const CAMPAIGN_ID = OID('a')
const BORROWER_CONTACT_ID = OID('b')
const conn = {
  db: { databaseName: 'tenant_demo' }
} as unknown as Parameters<typeof applyStatusRulesForContact>[0]

/**
 * Simulates the real inbound pipeline for a borrower + loanfile event:
 * 1. Extract & normalize LendingQB loan status (`readInboundLoanStatusFields`)
 * 2. Collapse/upsert contact and stamp `loanStatusChangedAt` only on real status changes (`planInboundContactCollapse`)
 * 3. Persist into tenant `Contact` store
 * 4. Run status automation (`applyStatusRulesForContact`)
 */
async function receiveBorrowerLoanEvent(payload: {
  externalId: string
  email: string
  firstName: string
  lastName: string
  loanFileId: string
  loanStatus?: string
  occurredAt: string
}) {
  const email = payload.email.toLowerCase()
  const existing = state.contacts.filter((c) => String(c.email).toLowerCase() === email)

  const setDoc: Record<string, unknown> = {
    externalId: payload.externalId,
    email,
    firstName: payload.firstName,
    lastName: payload.lastName,
    deletedAt: null,
    metadata: { loanFileId: payload.loanFileId },
    ...readInboundLoanStatusFields(payload, payload.occurredAt)
  }

  const [plan] = planInboundContactCollapse({
    rows: [{ email, externalId: payload.externalId, setDoc }],
    existing: existing.map((c) => ({
      _id: String(c._id),
      email: String(c.email),
      externalId: String(c.externalId ?? ''),
      createdAt: (c.createdAt as string) ?? payload.occurredAt,
      loanStatus: (c.loanStatus as string) ?? '',
      loanStatusKey: (c.loanStatusKey as string) ?? '',
      loanStatusUpdatedAt: (c.loanStatusUpdatedAt as Date) ?? null
    }))
  })

  if (!plan) throw new Error('Expected collapse plan')

  if (!plan.keepId) {
    state.contacts.push({
      _id: BORROWER_CONTACT_ID,
      createdAt: payload.occurredAt,
      isUnsubscribe: false,
      ...plan.setDoc
    })
  } else {
    const target = state.contacts.find((c) => String(c._id) === String(plan.keepId))
    if (!target) throw new Error('Expected existing contact to update')
    Object.assign(target, plan.setDoc)
  }

  const keptId = plan.keepId ?? BORROWER_CONTACT_ID
  await applyStatusRulesForContact(conn, keptId)
  return keptId
}

const newLeadRule = (over: Doc = {}): Doc => ({
  id: 'rule-new-lead',
  kind: 'enroll',
  enabled: true,
  statuses: [`${STATUS_RULE_STATUS_PREFIX}new lead`],
  campaignId: CAMPAIGN_ID,
  includeExisting: false,
  enabledAt: new Date('2026-11-30T00:00:00.000Z'),
  contactOwnerEmails: [],
  ...over
})

const draftCampaign = (): Doc => ({
  _id: CAMPAIGN_ID,
  name: 'New Lead Welcome Campaign',
  status: 'Draft',
  recipientsType: 'manual'
})

describe('End-to-end: new borrower + new loanfile with Lead New / New Lead auto-enroll (no send)', () => {
  beforeEach(() => {
    state.rules = []
    state.contacts = []
    state.campaigns = []
    state.listed = []
    state.ledger = []
    finalizeCampaignSendIfComplete.mockClear()
  })

  it('adds a new borrower to the campaign recipients when they arrive with loanfile status "Lead New"', async () => {
    state.campaigns.push(draftCampaign())
    state.rules.push(newLeadRule())

    await receiveBorrowerLoanEvent({
      externalId: 'borrower-1001',
      email: 'jane.borrower@example.com',
      firstName: 'Jane',
      lastName: 'Borrower',
      loanFileId: 'LF-2026-0001',
      loanStatus: 'Lead New',
      occurredAt: '2026-11-30T01:00:00.000Z'
    })

    expect(state.contacts[0]).toMatchObject({
      email: 'jane.borrower@example.com',
      loanStatusKey: 'lead new',
      loanStatusChangedAt: new Date('2026-11-30T01:00:00.000Z')
    })
    expect(state.listed).toHaveLength(1)
    expect(String(state.listed[0]!.campaign)).toBe(CAMPAIGN_ID)
    expect(String(state.listed[0]!.contact)).toBe(BORROWER_CONTACT_ID)
    // Nothing is sent: the owner reviews the recipients and presses Send themselves.
    expect(state.campaigns[0]!.status).toBe('Draft')
    expect(state.ledger).toHaveLength(0)
  })

  it('adds the borrower only once their loanfile updates the status to "New Lead"', async () => {
    state.campaigns.push(draftCampaign())
    state.rules.push(newLeadRule({ statuses: [statusRuleCategoryToken('new_active_leads')] }))

    await receiveBorrowerLoanEvent({
      externalId: 'borrower-2001',
      email: 'john.doe@example.com',
      firstName: 'John',
      lastName: 'Doe',
      loanFileId: 'LF-2026-0002',
      occurredAt: '2026-11-30T01:00:00.000Z'
    })
    expect(state.listed).toHaveLength(0)

    await receiveBorrowerLoanEvent({
      externalId: 'borrower-2001',
      email: 'john.doe@example.com',
      firstName: 'John',
      lastName: 'Doe',
      loanFileId: 'LF-2026-0002',
      loanStatus: 'New Lead',
      occurredAt: '2026-11-30T01:05:00.000Z'
    })
    expect(state.listed).toHaveLength(1)
    expect(state.campaigns[0]!.status).toBe('Draft')
    expect(state.ledger).toHaveLength(0)
  })

  it('adds only the 1 new borrower and leaves the 49 people already on the campaign untouched', async () => {
    state.campaigns.push(draftCampaign())
    for (let i = 1; i <= 49; i++) {
      state.listed.push({ _id: `old_${i}`, campaign: CAMPAIGN_ID, contact: String(i).padStart(24, '0') })
    }
    state.rules.push(newLeadRule())

    await receiveBorrowerLoanEvent({
      externalId: 'borrower-50',
      email: 'brand.new.lead@example.com',
      firstName: 'Brand',
      lastName: 'New',
      loanFileId: 'LF-2026-0050',
      loanStatus: 'Lead New',
      occurredAt: '2026-11-30T02:00:00.000Z'
    })

    expect(state.listed).toHaveLength(50)
    expect(state.listed.filter((r) => String(r.contact) === BORROWER_CONTACT_ID)).toHaveLength(1)
    expect(state.ledger).toHaveLength(0)
  })

  it('does not list the borrower twice when a duplicate "Lead New" / "New Lead" event arrives', async () => {
    state.campaigns.push(draftCampaign())
    state.rules.push(newLeadRule())

    for (const loanStatus of ['Lead New', 'New Lead']) {
      await receiveBorrowerLoanEvent({
        externalId: 'borrower-3001',
        email: 'repeat.lead@example.com',
        firstName: 'Repeat',
        lastName: 'Lead',
        loanFileId: 'LF-2026-0003',
        loanStatus,
        occurredAt: '2026-11-30T03:00:00.000Z'
      })
    }

    expect(state.listed).toHaveLength(1)
  })

  it('does not add anyone to a campaign that was already sent', async () => {
    state.campaigns.push({ ...draftCampaign(), status: 'Sent' })
    state.rules.push(newLeadRule())

    await receiveBorrowerLoanEvent({
      externalId: 'borrower-4001',
      email: 'late.lead@example.com',
      firstName: 'Late',
      lastName: 'Lead',
      loanFileId: 'LF-2026-0004',
      loanStatus: 'Lead New',
      occurredAt: '2026-11-30T04:00:00.000Z'
    })

    expect(state.listed).toHaveLength(0)
  })

  it('removes the borrower from the campaign when their loan moves to Processing (auto remove)', async () => {
    state.campaigns.push(draftCampaign())
    state.rules.push(
      newLeadRule(),
      {
        id: 'rule-processing',
        name: 'Pause during processing',
        kind: 'exclude',
        enabled: true,
        statuses: [statusRuleCategoryToken('active_borrowers')],
        campaignScope: 'all',
        campaignIds: [],
        includeExisting: false,
        enabledAt: new Date('2026-11-30T00:00:00.000Z'),
        contactOwnerEmails: []
      }
    )

    await receiveBorrowerLoanEvent({
      externalId: 'borrower-5001',
      email: 'moving.on@example.com',
      firstName: 'Moving',
      lastName: 'On',
      loanFileId: 'LF-2026-0005',
      loanStatus: 'Lead New',
      occurredAt: '2026-11-30T05:00:00.000Z'
    })
    expect(state.listed).toHaveLength(1)

    await receiveBorrowerLoanEvent({
      externalId: 'borrower-5001',
      email: 'moving.on@example.com',
      firstName: 'Moving',
      lastName: 'On',
      loanFileId: 'LF-2026-0005',
      loanStatus: 'LQB Processing',
      occurredAt: '2026-11-30T05:30:00.000Z'
    })
    expect(state.listed).toHaveLength(0)
    expect(state.campaigns[0]!.status).toBe('Draft')
  })
})
