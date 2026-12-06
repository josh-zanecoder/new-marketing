import { getRegistryConnection } from '@server/lib/mongoose'
import { isAdminAuthContext } from '@server/tenant/registry-auth'
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import { parseAllowTenantTracking } from '~~/shared/allowTenantTracking'
import { toTenantAdminRow } from '@server/utils/registry/tenantAdminRow'

/**
 * Superadmin-only: toggle whether this tenant may use the Tracking page.
 * Default ON when the field is missing; send false to hide Tracking.
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth as unknown
  if (!isAdminAuthContext(auth)) {
    throw createError({ statusCode: 403, message: 'Admin access required' })
  }

  const raw = getRouterParam(event, 'dbName') ?? ''
  const dbName = decodeURIComponent(raw)
  if (!dbName) {
    throw createError({ statusCode: 400, message: 'Missing tenant db name' })
  }

  const body = await readBody<{ allowTenantTracking?: unknown }>(event)
  if (typeof body?.allowTenantTracking !== 'boolean') {
    throw createError({
      statusCode: 400,
      message: 'allowTenantTracking is required (boolean)'
    })
  }
  // Body is always boolean here; store the explicit value (false hides Tracking).
  const allowTenantTracking = body.allowTenantTracking === true

  const registryConn = await getRegistryConnection()
  const existing = (await registryConn
    .collection('clients')
    .findOne({ dbName })) as RegistryTenantDoc | null

  if (!existing) {
    throw createError({ statusCode: 404, message: 'Tenant not found' })
  }

  await registryConn.collection('clients').updateOne(
    { dbName },
    { $set: { allowTenantTracking } }
  )

  const doc = await registryConn.collection('clients').findOne({ dbName })
  const tenant = doc ? toTenantAdminRow(doc as RegistryTenantDoc) : null
  if (!tenant) {
    throw createError({ statusCode: 500, message: 'Failed to load updated tenant' })
  }

  // Sanity: stored false must parse as off.
  if (allowTenantTracking !== parseAllowTenantTracking(tenant.allowTenantTracking)) {
    throw createError({ statusCode: 500, message: 'Tracking flag did not persist correctly' })
  }

  return { ok: true, tenant }
})
