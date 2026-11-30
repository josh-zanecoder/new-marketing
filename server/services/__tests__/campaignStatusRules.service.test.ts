/* eslint-disable import/first -- vi.mock must precede the imports it replaces */
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, unknown>

const state = {
  rules: [] as Array<Record<string, unknown>>,
  contacts: [] as Doc[],
  campaigns: [] as Doc[],
  recipients: [] as Doc[],
  activeJob: false
}
const enqueue = vi.fn(async () => null)
const finalize = vi.fn(async () => ({ finalized: false }))

function matches(doc: Doc, filter: Doc): boolean {
  return Object.entries(filter).every(([key, cond]) => {
    const v = doc[key]
    if (cond && typeof cond === 'object' && '$in' in (cond as Doc)) {
      const list = ((cond as Doc).$in as unknown[]).map(String)
      return list.includes(String(v))
    }
    return String(v) === String(cond)
  })
}
const chain = <T>(value: T) => {
  const c = { select: () => c, lean: async () => value, sort: () => c, limit: () => c }
  return c
}

const models = {
  Contact: {
    findById: (id: string) => chain(state.contacts.find((c) => String(c._id) === String(id)) ?? null)
  },
  Campaign: {
    findById: (id: string) => chain(state.campaigns.find((c) => String(c._id) === String(id)) ?? null),
    find: (filter: Doc) => chain(state.campaigns.filter((c) => matches(c, filter))),
    findOneAndUpdate: async (filter: Doc, update: { $set: Doc }) => {
      const doc = state.campaigns.find((c) => matches(c, filter))
      if (!doc) return null
      Object.assign(doc, update.$set)
      return doc
    },
    updateOne: async () => ({ modifiedCount: 1 })
  },
  CampaignRecipient: {
    find: (filter: Doc) => chain(state.recipients.filter((r) => matches(r, filter))),
    insertMany: async (rows: Doc[]) => {
      for (const r of rows) state.recipients.push({ ...r, _id: `row${state.recipients.length}` })
      return rows
    },
    updateMany: async (filter: Doc, update: { $set: Doc }) => {
      let n = 0
      for (const r of state.recipients) {
        if (matches(r, filter)) {
          Object.assign(r, update.$set)
          n++
        }
      }
      return { modifiedCount: n }
    },
    countDocuments: async (filter: Doc) => state.recipients.filter((r) => matches(r, filter)).length
  },
  CampaignStatusRule: { updateOne: async () => ({ modifiedCount: 1 }) }
}

vi.mock('@server/models/tenant/tenantClientModels', () => ({ getTenantClientModels: () => models }))
vi.mock('@server/queue/emailQueue', () => ({
  enqueueCampaignBatch: (...a: unknown[]) => enqueue(...(a as [])),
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
  finalizeCampaignSendIfComplete: (...a: unknown[]) => finalize(...(a as []))
}))

import { applyStatusRulesForContact } from '../campaignStatusRules.service'

const OID = (c: string) => c.repeat(24)
const CID = OID('c')
const NURTURE = OID('a')
const PROMO = OID('b')
const ENABLED_AT = new Date('2026-11-10T00:00:00.000Z')
const conn = { db: { databaseName: 'tenant_db' }, name: 'tenant_db' } as never

const enrollNewLead = {
  id: 'r-enroll',
  name: 'New lead nurture',
  kind: 'enroll',
  enabled: true,
  statuses: ['category:new_active_leads'],
  campaignId: NURTURE,
  includeExisting: false,
  enabledAt: ENABLED_AT,
  contactOwnerEmails: []
}
const excludeProcessing = {
  id: 'r-exclude',
  name: 'Pause during processing',
  kind: 'exclude',
  enabled: true,
  statuses: ['category:active_borrowers'],
  campaignScope: 'all',
  campaignIds: [],
  includeExisting: false,
  enabledAt: ENABLED_AT,
  contactOwnerEmails: []
}

function contact(over: Doc = {}): Doc {
  return {
    _id: CID,
    email: 'jane@example.com',
    loanStatusKey: 'lead new',
    loanStatusChangedAt: new Date('2026-11-11T00:00:00.000Z'),
    isUnsubscribe: false,
    deletedAt: null,
    metadata: {},
    ...over
  }
}

beforeEach(() => {
  state.rules = [enrollNewLead, excludeProcessing]
  state.contacts = [contact()]
  state.campaigns = [
    { _id: NURTURE, status: 'Draft', emailTemplate: 't1', sender: { email: 'lo@x.com' }, sendRunId: '' },
    { _id: PROMO, status: 'Sending', emailTemplate: 't2', sender: { email: 'lo@x.com' }, sendRunId: 'run-1' }
  ]
  state.recipients = []
  state.activeJob = false
  enqueue.mockClear()
  finalize.mockClear()
})

describe('enrollment (New Lead enters a nurture campaign)', () => {
  it('queues the contact and starts the campaign when they enter the status', async () => {
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toMatchObject([{ campaign: NURTURE, email: 'jane@example.com', status: 'pending' }])
    expect(state.campaigns[0]).toMatchObject({ status: 'Sending' })
    expect(enqueue).toHaveBeenCalledTimes(1)
  })

  it('does nothing when the status was entered before the rule was turned on', async () => {
    state.contacts = [contact({ loanStatusChangedAt: new Date('2026-11-01T00:00:00.000Z') })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(0)
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('enrolls a contact who is already in the status when the rule includes existing contacts', async () => {
    state.rules = [{ ...enrollNewLead, includeExisting: true }]
    state.contacts = [contact({ loanStatusChangedAt: undefined })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(1)
  })

  it('never queues the same person twice for one campaign (re-sent event)', async () => {
    await applyStatusRulesForContact(conn, CID)
    state.activeJob = true
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(1)
    expect(enqueue).toHaveBeenCalledTimes(1)
  })

  it('skips unsubscribed contacts', async () => {
    state.contacts = [contact({ isUnsubscribe: true })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(0)
  })

  it('skips a status that is not in the rule', async () => {
    state.contacts = [contact({ loanStatusKey: 'funded' })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(0)
  })

  it('leaves a paused campaign paused: the person waits in the queue', async () => {
    state.campaigns[0]!.status = 'Paused'
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(1)
    expect(state.campaigns[0]!.status).toBe('Paused')
    expect(enqueue).not.toHaveBeenCalled()
  })

  it('does not enroll into a scheduled campaign', async () => {
    state.campaigns[0]!.status = 'Scheduled'
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(0)
  })

  it('does not enroll when an exclude rule protects the target campaign', async () => {
    state.rules = [
      enrollNewLead,
      { ...excludeProcessing, statuses: ['category:new_active_leads'], campaignScope: 'selected', campaignIds: [NURTURE] }
    ]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(0)
  })

  it('re-queues someone who was removed earlier when they enter the status again', async () => {
    state.recipients = [{ _id: 'old', campaign: NURTURE, email: 'jane@example.com', status: 'aborted', error: 'Removed' }]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(1)
    expect(state.recipients[0]).toMatchObject({ status: 'pending' })
  })

  it('does not re-send to someone who already received the campaign', async () => {
    state.recipients = [{ _id: 'old', campaign: NURTURE, email: 'jane@example.com', status: 'sent' }]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients[0]).toMatchObject({ status: 'sent' })
    expect(enqueue).not.toHaveBeenCalled()
  })
})

describe('removal (LQB Processing leaves promotions)', () => {
  beforeEach(() => {
    state.contacts = [contact({ loanStatusKey: 'processing' })]
  })

  it('removes still-queued sends from active campaigns, including the nurture campaign', async () => {
    state.campaigns[0]!.status = 'Sending'
    state.recipients = [
      { _id: 'n1', campaign: NURTURE, email: 'jane@example.com', status: 'pending' },
      { _id: 'p1', campaign: PROMO, email: 'jane@example.com', status: 'pending' },
      { _id: 'p2', campaign: PROMO, email: 'other@example.com', status: 'pending' }
    ]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients.find((r) => r._id === 'n1')).toMatchObject({ status: 'aborted' })
    expect(state.recipients.find((r) => r._id === 'p1')).toMatchObject({
      status: 'aborted',
      error: 'Removed by status rule: Pause during processing'
    })
    expect(state.recipients.find((r) => r._id === 'p2')).toMatchObject({ status: 'pending' })
    expect(finalize).toHaveBeenCalled()
  })

  it('never touches an email that was already sent or is in flight', async () => {
    state.recipients = [
      { _id: 'p1', campaign: PROMO, email: 'jane@example.com', status: 'sent' },
      { _id: 'p2', campaign: PROMO, email: 'jane@example.com', status: 'sending' }
    ]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients.map((r) => r.status)).toEqual(['sent', 'sending'])
  })

  it('does not enroll the contact into the New Lead nurture campaign while in Processing', async () => {
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients).toHaveLength(0)
  })

  it('a rule that is turned off removes nobody', async () => {
    state.rules = [{ ...excludeProcessing, enabled: false }]
    state.recipients = [{ _id: 'p1', campaign: PROMO, email: 'jane@example.com', status: 'pending' }]
    await applyStatusRulesForContact(conn, CID)
    expect(state.recipients[0]).toMatchObject({ status: 'pending' })
  })
})
