import { getRegistryConnection } from '@server/lib/mongoose'
import {
  isRegisteredTenantAuthContext,
  type RegisteredTenantAuthContext
} from '@server/tenant/registry-auth'
import { parseAllowTenantAiFlyers } from '~~/shared/allowTenantAiFlyers'
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'

/** Ensure tenant auth + AI flyers flag ON; returns registry doc for key/brand. */
export async function requireTenantAiFlyers(event: {
  context: { auth?: unknown }
}): Promise<{
  dbName: string
  auth: RegisteredTenantAuthContext
  registryDoc: RegistryTenantDoc
}> {
  const auth = event.context.auth
  if (!isRegisteredTenantAuthContext(auth)) {
    throw createError({ statusCode: 403, message: 'Missing or invalid tenant context' })
  }
  const dbName = typeof auth.dbName === 'string' ? auth.dbName : ''
  if (!dbName) {
    throw createError({ statusCode: 403, message: 'Missing or invalid tenant context' })
  }

  const registry = await getRegistryConnection()
  const registryDoc = (await registry.collection('clients').findOne({
    dbName
  })) as RegistryTenantDoc | null
  if (!registryDoc || !parseAllowTenantAiFlyers(registryDoc.allowTenantAiFlyers)) {
    throw createError({
      statusCode: 403,
      message: 'Create flyers with AI is disabled for this tenant'
    })
  }

  return { dbName, auth, registryDoc }
}
