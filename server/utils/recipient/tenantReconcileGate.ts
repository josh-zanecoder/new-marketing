import { isAdvancedRecipientFilteringEnabledForDb } from './advancedRecipientFilteringFeature'

/**
 * Sync type Retail uses for its scheduled all-borrowers reconcile.
 * Only tenants with Advanced Recipient Filtering process it; every other tenant ignores it, so
 * existing companies keep exactly the contacts they get from launch sync and live events today.
 */
export const SYNC_TYPE_TENANT_RECONCILE = 'tenant_reconcile' as const

export function isTenantReconcileSyncType(syncType: string): boolean {
  return syncType === SYNC_TYPE_TENANT_RECONCILE
}

/** True when this sync event should be processed for the tenant. All other sync types always are. */
export async function shouldProcessSyncType(
  syncType: string,
  dbName: string,
  isEnabled: (dbName: string) => Promise<boolean> = isAdvancedRecipientFilteringEnabledForDb
): Promise<boolean> {
  if (!isTenantReconcileSyncType(syncType)) return true
  try {
    return await isEnabled(dbName)
  } catch {
    return false
  }
}
