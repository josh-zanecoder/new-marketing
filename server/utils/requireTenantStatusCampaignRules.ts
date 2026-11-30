import { getRegistryConnection } from '@server/lib/mongoose'
import {
  isRegisteredTenantAuthContext,
  isTenantApiKeyAuthContext,
  type RegisteredTenantAuthContext
} from '@server/tenant/registry-auth'
import {
  canRoleUseStatusCampaignRules,
  parseAllowTenantStatusCampaignRules
} from '~~/shared/allowTenantStatusCampaignRules'

/** Ensure tenant auth + superadmin Status-based campaign triggers toggle is ON. */
export async function requireTenantStatusCampaignRules(
  event: { context: { auth?: unknown } },
  disabledMessage = 'Status-based campaign triggers are disabled for this tenant'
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
    { projection: { allowTenantStatusCampaignRules: 1 } }
  )
  if (!parseAllowTenantStatusCampaignRules(regDoc?.allowTenantStatusCampaignRules)) {
    throw createError({ statusCode: 403, message: disabledMessage })
  }
  const role =
    isTenantApiKeyAuthContext(auth) && typeof auth.tenantUserRole === 'string'
      ? auth.tenantUserRole
      : ''
  if (!canRoleUseStatusCampaignRules(role)) {
    throw createError({
      statusCode: 403,
      message: 'Status Automation is only available to Marketing and Operations Manager roles'
    })
  }
  return { dbName, auth }
}
