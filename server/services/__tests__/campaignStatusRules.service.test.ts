/* eslint-disable import/first -- vi.mock must precede the imports it replaces */
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, unknown>

const state = {
  rules: [] as Array<Record<string, unknown>>,
  contacts: [] as Doc[],
  campaigns: [] as Doc[],
  /** The campaign's own recipient list (what the Send button uses). */
  listed: [] as Doc[],
  /** People the owner took out of a campaign by hand (Auto Enroll must not add them back). */
  optOuts: [] as Doc[],
  /** The send ledger. Status automation must never create rows here. */
  ledger: [] as Doc[],
  /** Tenant's Status Automation permission (registry flag + LendingQB status). */
  active: true
}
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

const ruleUpdate = vi.fn(async (..._args: unknown[]) => ({ modifiedCount: 1 }))

const models = {
  Contact: {
    findById: (id: string) => chain(state.contacts.find((c) => String(c._id) === String(id)) ?? null)
  },
  Campaign: {
    findById: (id: string) => chain(state.campaigns.find((c) => String(c._id) === String(id)) ?? null),
    find: (filter: Doc) => chain(state.campaigns.filter((c) => matches(c, filter)))
  },
  ManualRecipient: {
    find: (filter: Doc) => chain(state.listed.filter((r) => matches(r, filter))),
    insertMany: async (rows: Doc[]) => {
      for (const r of rows) state.listed.push({ ...r, _id: `row${state.listed.length}` })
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
    updateMany: async (filter: Doc, update: { $set: Doc }) => {
      let n = 0
      for (const r of state.ledger) {
        if (matches(r, filter)) {
          Object.assign(r, update.$set)
          n++
        }
      }
      return { modifiedCount: n }
    }
  },
  CampaignStatusRule: { updateOne: ruleUpdate },
  CampaignStatusRuleOptOut: {
    find: (filter: Doc) => chain(state.optOuts.filter((r) => matches(r, filter)))
  }
}

vi.mock('@server/models/tenant/tenantClientModels', () => ({ getTenantClientModels: () => models }))
vi.mock('@server/utils/campaignStatusRules/statusCampaignRulesFeature', () => ({
  isStatusCampaignRulesActiveForConnection: async () => state.active
}))
vi.mock('@server/utils/campaignStatusRules/statusRuleLoader', () => ({
  loadEnabledStatusRules: async () => state.rules
}))
vi.mock('../send-campaign.service', () => ({
  finalizeCampaignSendIfComplete: (...a: unknown[]) => finalize(...(a as []))
}))

import {
  applyStatusRulesForContact,
  enrollContactsIntoCampaign,
  reconcileStatusRulesForConnection,
  removeExcludedContactsFromCampaigns
} from '../campaignStatusRules.service'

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

const listedIds = () => state.listed.map((r) => String(r.contact))

beforeEach(() => {
  state.rules = [enrollNewLead, excludeProcessing]
  state.contacts = [contact()]
  state.campaigns = [
    { _id: NURTURE, status: 'Draft', recipientsType: 'manual' },
    { _id: PROMO, status: 'Draft', recipientsType: 'manual' }
  ]
  state.listed = []
  state.ledger = []
  state.optOuts = []
  state.active = true
  finalize.mockClear()
  ruleUpdate.mockClear()
})

describe('enrollment (New Lead is added to a nurture campaign)', () => {
  it('adds the contact to the campaign recipients when they enter the status', async () => {
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toMatchObject([{ campaign: NURTURE }])
    expect(listedIds()).toEqual([CID])
  })

  it('never sends: the campaign stays a Draft and the send ledger stays empty', async () => {
    await applyStatusRulesForContact(conn, CID)
    expect(state.campaigns[0]).toMatchObject({ status: 'Draft' })
    expect(state.ledger).toHaveLength(0)
  })

  it('does nothing when the status was entered before the rule was turned on', async () => {
    state.contacts = [contact({ loanStatusChangedAt: new Date('2026-11-01T00:00:00.000Z') })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(0)
  })

  it('adds a contact who is already in the status when the rule includes existing contacts', async () => {
    state.rules = [{ ...enrollNewLead, includeExisting: true }]
    state.contacts = [contact({ loanStatusChangedAt: undefined })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(1)
  })

  it('never lists the same person twice for one campaign (re-sent event)', async () => {
    await applyStatusRulesForContact(conn, CID)
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(1)
  })

  it('skips unsubscribed contacts', async () => {
    state.contacts = [contact({ isUnsubscribe: true })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(0)
  })

  it('skips a status that is not in the rule', async () => {
    state.contacts = [contact({ loanStatusKey: 'funded' })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(0)
  })

  it.each(['Sending', 'Paused', 'Stopped', 'Sent', 'Failed', 'Scheduled'])(
    'does not add anyone to a %s campaign',
    async (status) => {
      state.campaigns[0]!.status = status
      await applyStatusRulesForContact(conn, CID)
      expect(state.listed).toHaveLength(0)
    }
  )

  it('does not add anyone to a campaign that sends to a recipient list', async () => {
    state.campaigns[0] = { _id: NURTURE, status: 'Draft', recipientsType: 'list', recipientsListId: 'list-1' }
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(0)
  })

  it('does not add when an exclude rule protects the target campaign', async () => {
    state.rules = [
      enrollNewLead,
      { ...excludeProcessing, statuses: ['category:new_active_leads'], campaignScope: 'selected', campaignIds: [NURTURE] }
    ]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(0)
  })

  it('adds a person again when they re-enter the status after being removed', async () => {
    await applyStatusRulesForContact(conn, CID)
    state.contacts = [contact({ loanStatusKey: 'processing' })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(0)
    state.contacts = [contact({ loanStatusChangedAt: new Date('2026-11-12T00:00:00.000Z') })]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(1)
  })
})

describe('removal (LQB Processing leaves promotions)', () => {
  beforeEach(() => {
    state.contacts = [contact({ loanStatusKey: 'processing' })]
  })

  it('removes the person from every Draft campaign recipient list, leaving others alone', async () => {
    state.listed = [
      { _id: 'n1', campaign: NURTURE, contact: CID },
      { _id: 'p1', campaign: PROMO, contact: CID },
      { _id: 'p2', campaign: PROMO, contact: OID('d') }
    ]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed.map((r) => r._id)).toEqual(['p2'])
  })

  it('aborts a still-queued send on a campaign that is already sending, paused or stopped', async () => {
    state.campaigns[1]!.status = 'Sending'
    state.campaigns[0]!.status = 'Paused'
    state.ledger = [
      { _id: 'n1', campaign: NURTURE, email: 'jane@example.com', status: 'pending' },
      { _id: 'p1', campaign: PROMO, email: 'jane@example.com', status: 'pending' },
      { _id: 'p2', campaign: PROMO, email: 'other@example.com', status: 'pending' }
    ]
    await applyStatusRulesForContact(conn, CID)
    expect(state.ledger.find((r) => r._id === 'n1')).toMatchObject({ status: 'aborted' })
    expect(state.ledger.find((r) => r._id === 'p1')).toMatchObject({
      status: 'aborted',
      error: 'Removed by status rule: Pause during processing'
    })
    expect(state.ledger.find((r) => r._id === 'p2')).toMatchObject({ status: 'pending' })
    expect(finalize).toHaveBeenCalled()
  })

  it('never touches an email that was already sent or is in flight', async () => {
    state.campaigns[1]!.status = 'Sending'
    state.ledger = [
      { _id: 'p1', campaign: PROMO, email: 'jane@example.com', status: 'sent' },
      { _id: 'p2', campaign: PROMO, email: 'jane@example.com', status: 'sending' }
    ]
    await applyStatusRulesForContact(conn, CID)
    expect(state.ledger.map((r) => r.status)).toEqual(['sent', 'sending'])
  })

  it('does not add the contact to the New Lead nurture campaign while in Processing', async () => {
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(0)
  })

  it('removes a specific status (LQB In Underwriting) from a campaign fed by a broad category (Active Borrowers)', async () => {
    const ACTIVE = NURTURE
    const OPEN_ID = OID('d')
    state.rules = [
      {
        id: 'r-active',
        name: 'Active Borrowers',
        kind: 'enroll',
        enabled: true,
        statuses: ['category:active_borrowers'],
        campaignId: ACTIVE,
        includeExisting: true,
        enabledAt: ENABLED_AT,
        contactOwnerEmails: []
      },
      {
        id: 'r-uw',
        name: 'Stop LQB In Underwriting',
        kind: 'exclude',
        enabled: true,
        statuses: ['status:in underwriting'],
        campaignScope: 'all',
        campaignIds: [],
        includeExisting: false,
        enabledAt: ENABLED_AT,
        contactOwnerEmails: []
      }
    ]
    state.contacts = [
      contact({ _id: CID, email: 'uw@example.com', loanStatusKey: 'in underwriting' }),
      contact({ _id: OPEN_ID, email: 'open@example.com', loanStatusKey: 'loan open' })
    ]
    state.listed = [
      { _id: 'l1', campaign: ACTIVE, contact: CID },
      { _id: 'l2', campaign: ACTIVE, contact: OPEN_ID }
    ]

    await applyStatusRulesForContact(conn, CID)

    // The LQB In Underwriting contact is removed and NOT re-added; Loan Open stays.
    expect(state.listed.map((r) => String(r.contact))).toEqual([OPEN_ID])
  })

  it('a rule that is turned off removes nobody', async () => {
    state.rules = [{ ...excludeProcessing, enabled: false }]
    state.listed = [{ _id: 'p1', campaign: PROMO, contact: CID }]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(1)
  })
})

describe('permission: nothing changes unless Status Automation is on for the tenant', () => {
  beforeEach(() => {
    state.active = false
  })

  it('does not add anyone when a status changes', async () => {
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(0)
  })

  it('does not add anyone in a sync, even with "include existing"', async () => {
    state.rules = [{ ...enrollNewLead, includeExisting: true }]
    const res = await reconcileStatusRulesForConnection(conn)
    expect(res).toEqual({ enrolled: 0, removed: 0, failed: 0 })
    expect(state.listed).toHaveLength(0)
  })

  it('does not remove anyone from a campaign', async () => {
    state.listed = [{ _id: 'p1', campaign: PROMO, contact: CID }]
    state.contacts = [contact({ loanStatusKey: 'processing' })]
    await applyStatusRulesForContact(conn, CID)
    await removeExcludedContactsFromCampaigns(conn, state.rules as never, [
      { id: CID, email: 'jane@example.com', loanStatusKey: 'processing', ownerEmail: '' }
    ])
    expect(state.listed).toHaveLength(1)
  })

  it('the enroll function itself refuses to change a campaign', async () => {
    const res = await enrollContactsIntoCampaign(conn, NURTURE, [{ id: CID, email: 'jane@example.com' }])
    expect(res.added).toBe(0)
    expect(state.listed).toHaveLength(0)
  })
})

describe('a manual removal sticks, and every rule shows what it did', () => {
  it('never adds back a person the owner took out of that campaign', async () => {
    state.optOuts = [{ campaign: NURTURE, contact: CID }]
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toHaveLength(0)
  })

  it('an opt-out on one campaign does not block the same person on another campaign', async () => {
    state.optOuts = [{ campaign: PROMO, contact: CID }]
    await applyStatusRulesForContact(conn, CID)
    expect(listedIds()).toEqual([CID])
  })

  it('marks the rows it adds as added by a status rule', async () => {
    await applyStatusRulesForContact(conn, CID)
    expect(state.listed).toMatchObject([{ source: 'statusRule' }])
  })

  it('adds to the rule\'s running total when people are enrolled', async () => {
    await applyStatusRulesForContact(conn, CID)
    expect(ruleUpdate).toHaveBeenCalledWith({ _id: 'r-enroll' }, { $inc: { totalEnrolled: 1 } })
  })

  it('adds to the rule\'s running total when people are taken out', async () => {
    state.contacts = [contact({ loanStatusKey: 'processing' })]
    state.listed = [{ _id: 'p1', campaign: PROMO, contact: CID }]
    await applyStatusRulesForContact(conn, CID)
    expect(ruleUpdate).toHaveBeenCalledWith({ _id: 'r-exclude' }, { $inc: { totalRemoved: 1 } })
  })
})

describe('error handling', () => {
  it('shows a failed removal on the exclude rule instead of losing it', async () => {
    state.contacts = [contact({ loanStatusKey: 'processing' })]
    state.listed = [{ _id: 'p1', campaign: PROMO, contact: CID }]
    const spy = vi.spyOn(models.ManualRecipient, 'deleteMany').mockRejectedValueOnce(new Error('db down'))
    await applyStatusRulesForContact(conn, CID)
    spy.mockRestore()
    expect(ruleUpdate).toHaveBeenCalledWith(
      { _id: 'r-exclude' },
      { $set: expect.objectContaining({ lastError: 'db down' }) }
    )
  })
})
