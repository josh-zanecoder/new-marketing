import type { H3Event } from 'h3'
import { getRegistryConnection } from '@server/lib/mongoose'
import {
  isRegisteredTenantAuthContext,
  type RegisteredTenantAuthContext
} from '@server/tenant/registry-auth'
import { parseAllowTenantShareFlyers } from '~~/shared/allowTenantShareFlyers'
import { FLYER_SHARE_TENANT_DISABLED_MESSAGE } from '~~/shared/constants/flyerShareCopy'

/** Ensure tenant auth + superadmin Share flyers with contacts toggle is ON. */
export async function requireTenantShareFlyers(
  event: H3Event & { context: { auth?: unknown } },
  disabledMessage = FLYER_SHARE_TENANT_DISABLED_MESSAGE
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
    { projection: { allowTenantShareFlyers: 1 } }
  )
  if (!parseAllowTenantShareFlyers(regDoc?.allowTenantShareFlyers)) {
    throw createError({ statusCode: 403, message: disabledMessage })
  }
  return { dbName, auth }
}
