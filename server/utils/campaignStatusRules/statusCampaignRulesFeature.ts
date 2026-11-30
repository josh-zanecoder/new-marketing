import type { Connection } from 'mongoose'
import { getRegistryConnection } from '@server/lib/mongoose'
import { parseAllowTenantLendingQbStatus } from '~~/shared/allowTenantLendingQbStatus'
import { parseAllowTenantStatusCampaignRules } from '~~/shared/allowTenantStatusCampaignRules'

/**
 * Read the per-tenant "Status-based campaign triggers" toggle from the registry.
 *
 * The rules run on hot paths (every inbound contact event, every send batch), so the value is
 * cached briefly per tenant DB. The superadmin PATCH invalidates the local cache; other
 * instances pick the change up within the TTL.
 *
 * Rules also read the synced LendingQB loan status, so they only run while the tenant's
 * LendingQB loan status toggle is ON as well (`lendingQbStatusOn`).
 */
const CACHE_TTL_MS = 30_000

type CacheEntry = { rulesOn: boolean; lendingQbStatusOn: boolean; expiresAt: number }
const cache = new Map<string, CacheEntry>()

export function invalidateStatusCampaignRulesFeatureCache(dbName?: string): void {
  if (dbName) cache.delete(dbName)
  else cache.clear()
}

export type StatusCampaignRulesFeatureState = {
  /** Superadmin toggle for the feature itself. */
  rulesOn: boolean
  /** Superadmin toggle for the LendingQB loan status the rules read. */
  lendingQbStatusOn: boolean
  /** Rules may run: both toggles ON. */
  active: boolean
}

export async function getStatusCampaignRulesFeatureState(
  dbName: string
): Promise<StatusCampaignRulesFeatureState> {
  const name = String(dbName ?? '').trim()
  if (!name) return { rulesOn: false, lendingQbStatusOn: false, active: false }
  const now = Date.now()
  const hit = cache.get(name)
  if (hit && hit.expiresAt > now) {
    return {
      rulesOn: hit.rulesOn,
      lendingQbStatusOn: hit.lendingQbStatusOn,
      active: hit.rulesOn && hit.lendingQbStatusOn
    }
  }
  try {
    const registry = await getRegistryConnection()
    const doc = await registry
      .collection('clients')
      .findOne(
        { dbName: name },
        { projection: { allowTenantStatusCampaignRules: 1, allowTenantLendingQbStatus: 1 } }
      )
    const rulesOn = parseAllowTenantStatusCampaignRules(doc?.allowTenantStatusCampaignRules)
    const lendingQbStatusOn = parseAllowTenantLendingQbStatus(doc?.allowTenantLendingQbStatus)
    cache.set(name, { rulesOn, lendingQbStatusOn, expiresAt: now + CACHE_TTL_MS })
    return { rulesOn, lendingQbStatusOn, active: rulesOn && lendingQbStatusOn }
  } catch {
    // Fail closed: with the registry unreachable no rule runs and no send is changed.
    return { rulesOn: false, lendingQbStatusOn: false, active: false }
  }
}

/** True when status rules may run for this tenant DB (feature ON and LendingQB status ON). */
export async function isStatusCampaignRulesActiveForDb(dbName: string): Promise<boolean> {
  return (await getStatusCampaignRulesFeatureState(dbName)).active
}

/** Tenant connections are opened with `useDb(dbName)`, so the connection name is the DB name. */
export async function isStatusCampaignRulesActiveForConnection(
  tenantConn: Pick<Connection, 'name'>
): Promise<boolean> {
  return isStatusCampaignRulesActiveForDb(tenantConn.name)
}
