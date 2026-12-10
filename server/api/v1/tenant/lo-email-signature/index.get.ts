import { getRegistryConnection } from '@server/lib/mongoose'
import { isRegisteredTenantAuthContext } from '@server/tenant/registry-auth'
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import { parseAllowTenantLoEmailSignature } from '~~/shared/allowTenantLoEmailSignature'
import {
  getDefaultLoEmailSignatureHtmlTemplate,
  parseLoEmailSignatureHtml
} from '~~/shared/emailLoSignature'

/**
 * Tenant API key / session: read LO campaign signature HTML + enable flag.
 * Used by retail Admin → Marketing Signature (nmk_ key).
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth as unknown
  if (!isRegisteredTenantAuthContext(auth)) {
    throw createError({ statusCode: 401, message: 'Unauthorized' })
  }

  const dbName = String(auth.dbName || '').trim()
  if (!dbName) {
    throw createError({ statusCode: 400, message: 'Missing tenant db name' })
  }

  const registryConn = await getRegistryConnection()
  const doc = (await registryConn.collection('clients').findOne({ dbName })) as
    | RegistryTenantDoc
    | null
  if (!doc) {
    throw createError({ statusCode: 404, message: 'Tenant not found' })
  }

  const loEmailSignatureHtml = parseLoEmailSignatureHtml(doc.loEmailSignatureHtml)
  const allowTenantLoEmailSignature = parseAllowTenantLoEmailSignature(
    doc.allowTenantLoEmailSignature
  )
  const defaultHtml = getDefaultLoEmailSignatureHtmlTemplate()

  return {
    ok: true as const,
    allowTenantLoEmailSignature,
    loEmailSignatureHtml,
    defaultHtml,
    effectiveHtml: loEmailSignatureHtml?.trim() || defaultHtml
  }
})
