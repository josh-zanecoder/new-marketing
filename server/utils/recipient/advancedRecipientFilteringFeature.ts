import type { Connection } from 'mongoose'
import { getRegistryConnection } from '@server/lib/mongoose'
import { parseAllowTenantAdvancedRecipientFiltering } from '~~/shared/allowTenantAdvancedRecipientFiltering'

/**
 * Per-tenant Advanced Recipient Filtering toggle for code that has no request (Kafka handlers).
 * Request routes keep using `requireTenantAdvancedRecipientFiltering`.
 *
 * Short per-tenant cache, invalidated by the superadmin PATCH. Fails closed (OFF) when the
 * registry cannot be read, so other companies keep today's behavior.
 */
const CACHE_TTL_MS = 30_000

const cache = new Map<string, { value: boolean; expiresAt: number }>()

export function invalidateAdvancedRecipientFilteringFeatureCache(dbName?: string): void {
  if (dbName) cache.delete(dbName)
  else cache.clear()
}

export async function isAdvancedRecipientFilteringEnabledForDb(dbName: string): Promise<boolean> {
  const name = String(dbName ?? '').trim()
  if (!name) return false
  const now = Date.now()
  const hit = cache.get(name)
  if (hit && hit.expiresAt > now) return hit.value
  try {
    const registry = await getRegistryConnection()
    const doc = await registry
      .collection('clients')
      .findOne({ dbName: name }, { projection: { allowTenantAdvancedRecipientFiltering: 1 } })
    const value = parseAllowTenantAdvancedRecipientFiltering(doc?.allowTenantAdvancedRecipientFiltering)
    cache.set(name, { value, expiresAt: now + CACHE_TTL_MS })
    return value
  } catch {
    return false
  }
}

/** Tenant connections are opened with `useDb(dbName)`, so the connection name is the DB name. */
export async function isAdvancedRecipientFilteringEnabledForConnection(
  tenantConn: Pick<Connection, 'name'>
): Promise<boolean> {
  return isAdvancedRecipientFilteringEnabledForDb(tenantConn.name)
}
