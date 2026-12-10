import { getRegistryConnection } from '@server/lib/mongoose'
import { isRegisteredTenantAuthContext } from '@server/tenant/registry-auth'
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import { parseAllowTenantLoEmailSignature } from '~~/shared/allowTenantLoEmailSignature'
import {
  getDefaultLoEmailSignatureHtmlTemplate,
  normalizeLoEmailSignatureHtml,
  normalizeLoEmailSignatureHtmlInput,
  parseLoEmailSignatureHtml
} from '~~/shared/emailLoSignature'

/**
 * Tenant API key: update LO campaign signature HTML and/or enable flag.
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

  const body = await readBody<{
    allowTenantLoEmailSignature?: unknown
    loEmailSignatureHtml?: unknown
  }>(event)

  const hasFlag = typeof body?.allowTenantLoEmailSignature === 'boolean'
  const hasHtml = body?.loEmailSignatureHtml !== undefined
  if (!hasFlag && !hasHtml) {
    throw createError({
      statusCode: 400,
      message: 'Provide allowTenantLoEmailSignature and/or loEmailSignatureHtml'
    })
  }

  const $set: Record<string, unknown> = {}

  if (hasFlag) {
    $set.allowTenantLoEmailSignature = parseAllowTenantLoEmailSignature(
      body.allowTenantLoEmailSignature
    )
  }

  if (hasHtml) {
    try {
      let next = normalizeLoEmailSignatureHtmlInput(body.loEmailSignatureHtml)
      const defaultHtml = getDefaultLoEmailSignatureHtmlTemplate()
      if (
        next &&
        normalizeLoEmailSignatureHtml(next) === normalizeLoEmailSignatureHtml(defaultHtml)
      ) {
        next = null
      }
      $set.loEmailSignatureHtml = next
    } catch (err) {
      throw createError({
        statusCode: 400,
        message: err instanceof Error ? err.message : 'Invalid loEmailSignatureHtml'
      })
    }
  }

  const registryConn = await getRegistryConnection()
  const existing = (await registryConn.collection('clients').findOne({ dbName })) as
    | RegistryTenantDoc
    | null
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Tenant not found' })
  }

  await registryConn.collection('clients').updateOne({ dbName }, { $set })

  const doc = (await registryConn.collection('clients').findOne({ dbName })) as
    | RegistryTenantDoc
    | null
  if (!doc) {
    throw createError({ statusCode: 500, message: 'Failed to load updated tenant' })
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
