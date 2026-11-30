/* eslint-disable import/first -- vi.mock must precede the imports it replaces */
import { beforeEach, describe, expect, it, vi } from 'vitest'

type Doc = Record<string, unknown>

const state = {
  campaignStatus: 'Stopped' as string,
  feedingRule: null as Doc | null
}
const beginCampaignSend = vi.fn(async () => ({ started: true }))
const releaseAbandoned = vi.fn(async () => undefined)
const removeJobs = vi.fn(async () => undefined)

const chain = <T>(value: T) => {
  const c = { select: () => c, lean: async () => value, sort: () => c, limit: () => c }
  return c
}

const models = {
  Campaign: {
    findOne: () => chain({ _id: 'camp', status: state.campaignStatus })
  },
  CampaignStatusRule: {
    findOne: () => chain(state.feedingRule)
  },
  CampaignRecipient: {
    updateMany: vi.fn(async () => ({ modifiedCount: 0 }))
  }
}

vi.mock('@server/models/tenant/tenantClientModels', () => ({ getTenantClientModels: () => models }))
vi.mock('@server/queue/emailQueue', () => ({
  hasActiveCampaignSendJob: async () => false,
  removeCampaignBatchJobs: (...a: unknown[]) => removeJobs(...(a as [])),
  removeScheduledCampaignJob: async () => undefined
}))
vi.mock('@server/utils/campaignSend/releaseAbandonedSendingRecipients', () => ({
  releaseAbandonedSendingRecipients: (...a: unknown[]) => releaseAbandoned(...(a as []))
}))
vi.mock('../send-campaign.service', () => ({
  beginCampaignSend: (...a: unknown[]) => beginCampaignSend(...(a as [])),
  finalizeCampaignSendIfComplete: async () => ({ finalized: false })
}))

import { restartCampaignSend } from '../campaign-send-control.service'

// `createError` is a Nuxt auto-import; provide a stand-in that keeps the HTTP status code.
vi.stubGlobal(
  'createError',
  (opts: { statusCode: number; message: string }) =>
    Object.assign(new Error(opts.message), { statusCode: opts.statusCode })
)

const conn = { db: { databaseName: 'tenant_test' } } as unknown as Parameters<typeof restartCampaignSend>[0]

describe('restartCampaignSend on a status-rule campaign', () => {
  beforeEach(() => {
    state.campaignStatus = 'Stopped'
    state.feedingRule = null
    beginCampaignSend.mockClear()
    releaseAbandoned.mockClear()
    removeJobs.mockClear()
    models.CampaignRecipient.updateMany.mockClear()
  })

  it('refuses to re-send to everyone when an enabled rule feeds the campaign', async () => {
    state.feedingRule = { name: 'New Lead nurture' }

    await expect(restartCampaignSend(conn, 'camp')).rejects.toMatchObject({ statusCode: 409 })
    expect(beginCampaignSend).not.toHaveBeenCalled()
    expect(removeJobs).not.toHaveBeenCalled()
    expect(models.CampaignRecipient.updateMany).not.toHaveBeenCalled()
  })

  it('still restarts a stopped campaign that no rule feeds', async () => {
    state.feedingRule = null

    await restartCampaignSend(conn, 'camp')
    expect(models.CampaignRecipient.updateMany).toHaveBeenCalledTimes(1)
    expect(beginCampaignSend).toHaveBeenCalledTimes(1)
  })

  it('still rejects campaigns that are not paused or stopped', async () => {
    state.campaignStatus = 'Sent'
    state.feedingRule = { name: 'New Lead nurture' }

    await expect(restartCampaignSend(conn, 'camp')).rejects.toMatchObject({ statusCode: 400 })
    expect(beginCampaignSend).not.toHaveBeenCalled()
  })
})
