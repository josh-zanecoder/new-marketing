import { getRegistryConnection } from '@server/lib/mongoose'
import {
  isRegisteredTenantAuthContext,
  type RegisteredTenantAuthContext
} from '@server/tenant/registry-auth'
import { parseAllowTenantCustomMarketing } from '~~/shared/allowTenantCustomMarketing'

/** Ensure tenant auth + Custom Marketing page is enabled (default ON). */
export async function requireTenantCustomMarketing(
  event: { context: { auth?: unknown } },
  disabledMessage = 'Custom Marketing is disabled for this tenant'
): Promise<{ dbName: string; auth: RegisteredTenantAuthContext }> {
  const auth = event.context.auth
  if (!isRegisteredTenantAuthContext(auth)) {
    throw createError({ statusCode: 403, message: 'Missing or invalid tenant context' })
  }
  const dbName = typeof auth.dbName === 'string' ? auth.dbName : ''
  if (!dbName) {
    throw createError({ statusCode: 403, message: 'Missing or invalid tenant context' })
  }
  const registry = await getRegistryConnection()
  const regDoc = await registry.collection('clients').findOne(
    { dbName },
    { projection: { allowTenantCustomMarketing: 1 } }
  )
  if (!parseAllowTenantCustomMarketing(regDoc?.allowTenantCustomMarketing)) {
    throw createError({ statusCode: 403, message: disabledMessage })
  }
  return { dbName, auth }
}
