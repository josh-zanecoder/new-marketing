/* eslint-disable import/first -- vi.mock must precede the imports it replaces */
import { beforeEach, describe, expect, it, vi } from 'vitest'

const reconcile = vi.fn()
const findById = vi.fn()

vi.mock('@server/services/campaignStatusRules.service', () => ({
  reconcileStatusRulesForConnection: (...a: unknown[]) => reconcile(...a)
}))
vi.mock('@server/models/tenant/tenantClientModels', () => ({
  getTenantClientModels: () => ({
    CampaignStatusRule: { findById: (...a: unknown[]) => ({ lean: async () => findById(...a) }) }
  })
}))

import { runRuleAfterSave, STATUS_RULE_FIRST_RUN_WARNING } from '../statusRuleApi'

const conn = {} as never
const saved = { _id: 'r1', name: 'saved copy' } as never

beforeEach(() => {
  reconcile.mockReset()
  findById.mockReset()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('runRuleAfterSave', () => {
  it('runs only the saved rule and returns the fresh copy without a warning', async () => {
    reconcile.mockResolvedValue({ enrolled: 2, removed: 0, failed: 0 })
    findById.mockReturnValue({ _id: 'r1', name: 'fresh copy', totalEnrolled: 2 })
    const res = await runRuleAfterSave(conn, 'r1', saved)
    expect(reconcile).toHaveBeenCalledWith(conn, { ruleIds: ['r1'] })
    expect(res.rule).toMatchObject({ name: 'fresh copy' })
    expect(res.warning).toBeUndefined()
  })

  it('warns when the first run reports a failure, but still returns the rule', async () => {
    reconcile.mockResolvedValue({ enrolled: 0, removed: 0, failed: 1 })
    findById.mockReturnValue({ _id: 'r1', lastError: 'boom' })
    const res = await runRuleAfterSave(conn, 'r1', saved)
    expect(res.warning).toBe(STATUS_RULE_FIRST_RUN_WARNING)
    expect(res.rule).toMatchObject({ lastError: 'boom' })
  })

  it('warns instead of throwing when the run itself crashes', async () => {
    reconcile.mockRejectedValue(new Error('db down'))
    findById.mockReturnValue(null)
    const res = await runRuleAfterSave(conn, 'r1', saved)
    expect(res.warning).toBe(STATUS_RULE_FIRST_RUN_WARNING)
    expect(res.rule).toBe(saved)
  })

  it('falls back to the saved copy when the re-read fails', async () => {
    reconcile.mockResolvedValue({ enrolled: 0, removed: 0, failed: 0 })
    findById.mockImplementation(() => {
      throw new Error('read failed')
    })
    const res = await runRuleAfterSave(conn, 'r1', saved)
    expect(res.rule).toBe(saved)
    expect(res.warning).toBeUndefined()
  })
})
