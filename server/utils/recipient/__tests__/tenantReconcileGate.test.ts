import { describe, expect, it, vi } from 'vitest'
import {
  isTenantReconcileSyncType,
  shouldProcessSyncType,
  SYNC_TYPE_TENANT_RECONCILE
} from '../tenantReconcileGate'

vi.mock('@server/lib/mongoose', () => ({ getRegistryConnection: vi.fn() }))

describe('isTenantReconcileSyncType', () => {
  it('only matches the reconcile sync type', () => {
    expect(isTenantReconcileSyncType(SYNC_TYPE_TENANT_RECONCILE)).toBe(true)
    expect(isTenantReconcileSyncType('login_reconcile')).toBe(false)
    expect(isTenantReconcileSyncType('login_reconcile_delta')).toBe(false)
    expect(isTenantReconcileSyncType('')).toBe(false)
  })
})

describe('shouldProcessSyncType', () => {
  it.each(['login_reconcile', 'login_reconcile_delta', 'anything_else'])(
    'always processes %s without checking the feature',
    async (syncType) => {
      const isEnabled = vi.fn().mockResolvedValue(false)
      await expect(shouldProcessSyncType(syncType, 'db_a', isEnabled)).resolves.toBe(true)
      expect(isEnabled).not.toHaveBeenCalled()
    }
  )

  it('processes the reconcile when the tenant has Advanced Recipient Filtering', async () => {
    const isEnabled = vi.fn().mockResolvedValue(true)
    await expect(shouldProcessSyncType('tenant_reconcile', 'db_a', isEnabled)).resolves.toBe(true)
    expect(isEnabled).toHaveBeenCalledWith('db_a')
  })

  it('ignores the reconcile when the tenant does not have the feature', async () => {
    const isEnabled = vi.fn().mockResolvedValue(false)
    await expect(shouldProcessSyncType('tenant_reconcile', 'db_a', isEnabled)).resolves.toBe(false)
  })

  it('ignores the reconcile when the permission check fails (fails closed)', async () => {
    const isEnabled = vi.fn().mockRejectedValue(new Error('registry down'))
    await expect(shouldProcessSyncType('tenant_reconcile', 'db_a', isEnabled)).resolves.toBe(false)
  })
})
