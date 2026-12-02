/* eslint-disable import/first -- vi.mock must precede the imports it replaces */
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, unknown>

const state = {
  listed: [] as Doc[],
  optOuts: [] as Doc[],
  feeding: true
}
const chain = <T>(value: T) => {
  const c = { select: () => c, lean: async () => value }
  return c
}
const inList = (v: unknown, cond: Doc) => ((cond.$in as unknown[]) ?? []).map(String).includes(String(v))

const models = {
  ManualRecipient: {
    find: (f: Doc) => chain(state.listed.filter((r) => String(r.campaign) === String(f.campaign))),
    deleteMany: vi.fn(async (f: Doc) => {
      state.listed = state.listed.filter((r) => !inList(r.contact, f.contact as Doc))
      return {}
    }),
    insertMany: vi.fn(async (rows: Doc[]) => {
      state.listed.push(...rows)
      return rows
    })
  },
  CampaignStatusRule: { exists: async () => (state.feeding ? { _id: 'rule' } : null) },
  CampaignStatusRuleOptOut: {
    bulkWrite: vi.fn(async (ops: Array<{ updateOne: { filter: Doc } }>) => {
      for (const op of ops) state.optOuts.push({ ...op.updateOne.filter })
      return {}
    }),
    deleteMany: vi.fn(async (f: Doc) => {
      state.optOuts = state.optOuts.filter((r) => !inList(r.contact, f.contact as Doc))
      return {}
    })
  }
}

vi.mock('@server/models/tenant/tenantClientModels', () => ({ getTenantClientModels: () => models }))

import { syncCampaignManualRecipients } from '../syncCampaignManualRecipients'

const CAMPAIGN = 'a'.repeat(24)
const conn = {} as never
const BEFORE = new Date('2026-12-01T09:00:00.000Z')
const AFTER = new Date('2026-12-01T10:05:00.000Z')
const LOADED = '2026-12-01T10:00:00.000Z'
const ids = (...c: string[]) => c as never[]
const listedContacts = () => state.listed.map((r) => String(r.contact)).sort()

beforeEach(() => {
  state.listed = []
  state.optOuts = []
  state.feeding = true
  vi.clearAllMocks()
})

describe('syncCampaignManualRecipients', () => {
  it('only inserts and deletes the differences (never a wipe)', async () => {
    state.listed = [
      { campaign: CAMPAIGN, contact: 'keep' },
      { campaign: CAMPAIGN, contact: 'drop' }
    ]
    await syncCampaignManualRecipients(conn, CAMPAIGN as never, ids('keep', 'add'))
    expect(listedContacts()).toEqual(['add', 'keep'])
    expect(models.ManualRecipient.deleteMany).toHaveBeenCalledTimes(1)
    expect(models.ManualRecipient.insertMany).toHaveBeenCalledTimes(1)
  })

  it('does not touch the database when nothing changed', async () => {
    state.listed = [{ campaign: CAMPAIGN, contact: 'a' }]
    await syncCampaignManualRecipients(conn, CAMPAIGN as never, ids('a'))
    expect(models.ManualRecipient.deleteMany).not.toHaveBeenCalled()
    expect(models.ManualRecipient.insertMany).not.toHaveBeenCalled()
  })

  it('keeps a person a rule added after the page loaded', async () => {
    state.listed = [
      { campaign: CAMPAIGN, contact: 'seen', source: 'statusRule', createdAt: BEFORE },
      { campaign: CAMPAIGN, contact: 'fresh', source: 'statusRule', createdAt: AFTER }
    ]
    await syncCampaignManualRecipients(conn, CAMPAIGN as never, ids(), { loadedAt: LOADED })
    expect(listedContacts()).toEqual(['fresh'])
  })

  it('remembers who the owner removed when a rule feeds the campaign', async () => {
    state.listed = [{ campaign: CAMPAIGN, contact: 'x', source: 'statusRule', createdAt: BEFORE }]
    await syncCampaignManualRecipients(conn, CAMPAIGN as never, ids(), { loadedAt: LOADED })
    expect(state.optOuts.map((r) => String(r.contact))).toEqual(['x'])
  })

  it('does not remember removals for a campaign no rule feeds', async () => {
    state.feeding = false
    state.listed = [{ campaign: CAMPAIGN, contact: 'x' }]
    await syncCampaignManualRecipients(conn, CAMPAIGN as never, ids())
    expect(state.optOuts).toEqual([])
    expect(models.CampaignStatusRuleOptOut.bulkWrite).not.toHaveBeenCalled()
  })

  it('forgets an opt-out when the owner adds the person back', async () => {
    state.optOuts = [{ campaign: CAMPAIGN, contact: 'x' }]
    await syncCampaignManualRecipients(conn, CAMPAIGN as never, ids('x'))
    expect(state.optOuts).toEqual([])
    expect(listedContacts()).toEqual(['x'])
  })

  it('ignores a duplicate-key error from a rule that listed the person first', async () => {
    models.ManualRecipient.insertMany.mockRejectedValueOnce(
      Object.assign(new Error('E11000 dup'), { code: 11000 })
    )
    await expect(
      syncCampaignManualRecipients(conn, CAMPAIGN as never, ids('a'))
    ).resolves.toBeDefined()
  })

  it('still raises real insert errors', async () => {
    models.ManualRecipient.insertMany.mockRejectedValueOnce(new Error('disk full'))
    await expect(syncCampaignManualRecipients(conn, CAMPAIGN as never, ids('a'))).rejects.toThrow('disk full')
  })
})
