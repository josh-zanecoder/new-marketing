/* eslint-disable import/first -- vi.mock must precede the imports it replaces */
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, unknown>

const state = {
  rules: [] as Doc[],
  contacts: [] as Doc[],
  campaigns: [] as Doc[],
  recipients: [] as Doc[],
  activeJob: false
}

const enqueueCampaignBatch = vi.fn(async () => null)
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
    find: (filter: Doc) => chain(state.campaigns.filter((c) => matches(c, filter))),
    findOneAndUpdate: async (filter: Doc, update: { $set?: Doc; $unset?: Doc }) => {
      const doc = state.campaigns.find((c) => matches(c, filter))
      if (!doc) return null
      if (update.$set) Object.assign(doc, update.$set)
      if (update.$unset) {
        for (const k of Object.keys(update.$unset)) {
          Reflect.deleteProperty(doc, k)
        }
      }
      return doc
    },
    updateOne: async () => ({ modifiedCount: 1 })
  },
  CampaignRecipient: {
    find: (filter: Doc) => chain(state.recipients.filter((r) => matches(r, filter))),
    insertMany: async (rows: Doc[]) => {
      for (const r of rows) {
        state.recipients.push({ ...r, _id: `rcpt_${state.recipients.length + 1}` })
      }
      return rows
    },
    updateMany: async (filter: Doc, update: { $set?: Doc; $unset?: Doc }) => {
      let modified = 0
      for (const r of state.recipients) {
        if (!matches(r, filter)) continue
        if (update.$set) Object.assign(r, update.$set)
        if (update.$unset) {
          for (const k of Object.keys(update.$unset)) {
            Reflect.deleteProperty(r, k)
          }
        }
        modified++
      }
      return { modifiedCount: modified }
    },
    countDocuments: async (filter: Doc) =>
      state.recipients.filter((r) => matches(r, filter)).length
  },
  CampaignStatusRule: {
    updateOne: async () => ({ modifiedCount: 1 })
  }
}

vi.mock('@server/models/tenant/tenantClientModels', () => ({ getTenantClientModels: () => models }))
vi.mock('@server/queue/emailQueue', () => ({
  enqueueCampaignBatch: (...args: unknown[]) => enqueueCampaignBatch(...(args as [])),
  hasActiveCampaignSendJob: async () => state.activeJob
}))
vi.mock('@server/utils/campaignStatusRules/statusCampaignRulesFeature', () => ({
  isStatusCampaignRulesActiveForConnection: async () => true
}))
vi.mock('@server/utils/campaignStatusRules/statusRuleLoader', () => ({
  loadEnabledStatusRules: async () => state.rules
}))
vi.mock('@server/utils/emailTemplate/assertCampaignEmailTemplateApprovedForSend', () => ({
  assertCampaignEmailTemplateApprovedForSend: async () => undefined
}))
vi.mock('../send-campaign.service', () => ({
  finalizeCampaignSendIfComplete: (...args: unknown[]) =>
    finalizeCampaignSendIfComplete(...(args as []))
}))

import { readInboundLoanStatusFields } from '@server/utils/contact/inboundLoanStatus'
import { planInboundContactCollapse } from '@server/utils/contact/collapseInboundContactsByEmail'
import { claimCampaignRecipientBatch } from '@server/utils/campaignSend/claimCampaignRecipientBatch'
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

describe('End-to-end: new borrower + new loanfile with Lead New / New Lead auto-send', () => {
  beforeEach(() => {
    state.rules = []
    state.contacts = []
    state.campaigns = []
    state.recipients = []
    state.activeJob = false
    enqueueCampaignBatch.mockClear()
    finalizeCampaignSendIfComplete.mockClear()
  })

  it('auto-enrolls and sends the configured campaign when a new borrower arrives with loanfile status "Lead New"', async () => {
    // 1. Campaign configured for New Lead automation (Draft, ready with approved template & sender)
    state.campaigns.push({
      _id: CAMPAIGN_ID,
      name: 'New Lead Welcome Campaign',
      status: 'Draft',
      emailTemplate: OID('e'),
      sender: { email: 'marketing@lender.com', name: 'Marketing Team' }
    })

    // 2. Status rule configured on "New Lead" (stored as canonical status:new lead)
    state.rules.push({
      id: 'rule-new-lead',
      kind: 'enroll',
      enabled: true,
      statuses: [`${STATUS_RULE_STATUS_PREFIX}new lead`],
      campaignId: CAMPAIGN_ID,
      includeExisting: false,
      enabledAt: new Date('2026-11-30T00:00:00.000Z'),
      contactOwnerEmails: []
    })

    // 3. New borrower + new loanfile arrives with LendingQB status "Lead New"
    await receiveBorrowerLoanEvent({
      externalId: 'borrower-1001',
      email: 'jane.borrower@example.com',
      firstName: 'Jane',
      lastName: 'Borrower',
      loanFileId: 'LF-2026-0001',
      loanStatus: 'Lead New',
      occurredAt: '2026-11-30T01:00:00.000Z'
    })

    // 4. Verify contact stored with normalized status & change timestamp
    expect(state.contacts).toHaveLength(1)
    expect(state.contacts[0]).toMatchObject({
      email: 'jane.borrower@example.com',
      loanStatus: 'Lead New',
      loanStatusKey: 'lead new',
      loanStatusChangedAt: new Date('2026-11-30T01:00:00.000Z')
    })

    // 5. Verify borrower was queued into the campaign and campaign flipped Draft -> Sending
    expect(state.recipients).toEqual([
      expect.objectContaining({
        campaign: CAMPAIGN_ID,
        email: 'jane.borrower@example.com',
        status: 'pending'
      })
    ])
    expect(state.campaigns[0]!.status).toBe('Sending')
    expect(enqueueCampaignBatch).toHaveBeenCalledTimes(1)
    expect(enqueueCampaignBatch).toHaveBeenCalledWith(
      expect.objectContaining({
        campaignId: CAMPAIGN_ID,
        dbName: 'tenant_demo',
        page: 0
      })
    )
  })

  it('auto-sends when a new borrower is created first without status, then their new loanfile updates status to "New Lead"', async () => {
    state.campaigns.push({
      _id: CAMPAIGN_ID,
      name: 'New Lead Welcome Campaign',
      status: 'Draft',
      emailTemplate: OID('e'),
      sender: { email: 'marketing@lender.com' }
    })
    state.rules.push({
      id: 'rule-new-lead-group',
      kind: 'enroll',
      enabled: true,
      statuses: [statusRuleCategoryToken('new_active_leads')],
      campaignId: CAMPAIGN_ID,
      includeExisting: false,
      enabledAt: new Date('2026-11-30T00:00:00.000Z'),
      contactOwnerEmails: []
    })

    // Step 1: Borrower created without a loan status yet -> nothing sent
    await receiveBorrowerLoanEvent({
      externalId: 'borrower-2001',
      email: 'john.doe@example.com',
      firstName: 'John',
      lastName: 'Doe',
      loanFileId: 'LF-2026-0002',
      occurredAt: '2026-11-30T01:00:00.000Z'
    })
    expect(state.recipients).toHaveLength(0)
    expect(state.campaigns[0]!.status).toBe('Draft')
    expect(enqueueCampaignBatch).not.toHaveBeenCalled()

    // Step 2: Loanfile updates status to "New Lead" -> auto-enrolls & triggers send immediately
    await receiveBorrowerLoanEvent({
      externalId: 'borrower-2001',
      email: 'john.doe@example.com',
      firstName: 'John',
      lastName: 'Doe',
      loanFileId: 'LF-2026-0002',
      loanStatus: 'New Lead',
      occurredAt: '2026-11-30T01:05:00.000Z'
    })
    expect(state.recipients).toHaveLength(1)
    expect(state.recipients[0]).toMatchObject({
      email: 'john.doe@example.com',
      status: 'pending'
    })
    expect(state.campaigns[0]!.status).toBe('Sending')
    expect(enqueueCampaignBatch).toHaveBeenCalledTimes(1)
  })

  it('sends ONLY to the 1 newly updated borrower when the campaign already has 50 previously sent recipients', async () => {
    // Campaign already finished sending to 50 borrowers earlier
    state.campaigns.push({
      _id: CAMPAIGN_ID,
      name: 'New Lead Welcome Campaign',
      status: 'Sent',
      emailTemplate: OID('e'),
      sender: { email: 'marketing@lender.com' }
    })
    for (let i = 1; i <= 50; i++) {
      state.recipients.push({
        _id: `old_${i}`,
        campaign: CAMPAIGN_ID,
        email: `existing${i}@example.com`,
        status: 'sent'
      })
    }

    state.rules.push({
      id: 'rule-new-lead',
      kind: 'enroll',
      enabled: true,
      statuses: [`${STATUS_RULE_STATUS_PREFIX}new lead`],
      campaignId: CAMPAIGN_ID,
      includeExisting: false,
      enabledAt: new Date('2026-11-30T00:00:00.000Z'),
      contactOwnerEmails: []
    })

    // 1 new borrower enters "Lead New"
    await receiveBorrowerLoanEvent({
      externalId: 'borrower-51',
      email: 'brand.new.lead@example.com',
      firstName: 'Brand',
      lastName: 'New',
      loanFileId: 'LF-2026-0051',
      loanStatus: 'Lead New',
      occurredAt: '2026-11-30T02:00:00.000Z'
    })

    expect(state.campaigns[0]!.status).toBe('Sending')
    expect(enqueueCampaignBatch).toHaveBeenCalledTimes(1)

    // Worker claims the batch to send: ONLY the 1 new borrower is claimed, never the 50 already-sent ones
    const claimed = await claimCampaignRecipientBatch(
      models.CampaignRecipient as unknown as Parameters<typeof claimCampaignRecipientBatch>[0],
      CAMPAIGN_ID,
      100
    )
    expect(claimed).toHaveLength(1)
    expect(claimed[0]!.email).toBe('brand.new.lead@example.com')

    const stillSentCount = state.recipients.filter((r) => r.status === 'sent').length
    expect(stillSentCount).toBe(50)
  })

  it('does not send twice when a duplicate "Lead New" / "New Lead" status event arrives for the same borrower', async () => {
    state.campaigns.push({
      _id: CAMPAIGN_ID,
      name: 'New Lead Welcome Campaign',
      status: 'Draft',
      emailTemplate: OID('e'),
      sender: { email: 'marketing@lender.com' }
    })
    state.rules.push({
      id: 'rule-new-lead',
      kind: 'enroll',
      enabled: true,
      statuses: [`${STATUS_RULE_STATUS_PREFIX}new lead`],
      campaignId: CAMPAIGN_ID,
      includeExisting: false,
      enabledAt: new Date('2026-11-30T00:00:00.000Z'),
      contactOwnerEmails: []
    })

    await receiveBorrowerLoanEvent({
      externalId: 'borrower-3001',
      email: 'repeat.lead@example.com',
      firstName: 'Repeat',
      lastName: 'Lead',
      loanFileId: 'LF-2026-0003',
      loanStatus: 'Lead New',
      occurredAt: '2026-11-30T03:00:00.000Z'
    })

    // Simulate worker finishing the send
    state.recipients[0]!.status = 'sent'
    state.campaigns[0]!.status = 'Sent'
    enqueueCampaignBatch.mockClear()

    // Duplicate event arrives with the alternate spelling "New Lead"
    await receiveBorrowerLoanEvent({
      externalId: 'borrower-3001',
      email: 'repeat.lead@example.com',
      firstName: 'Repeat',
      lastName: 'Lead',
      loanFileId: 'LF-2026-0003',
      loanStatus: 'New Lead',
      occurredAt: '2026-11-30T03:10:00.000Z'
    })

    expect(state.recipients).toHaveLength(1)
    expect(state.recipients[0]!.status).toBe('sent')
    expect(state.campaigns[0]!.status).toBe('Sent')
    expect(enqueueCampaignBatch).not.toHaveBeenCalled()
  })
})
