import { requireTenantAiFlyerBrandOverride } from '@server/utils/aiFlyer/requireTenantAiFlyerBrandOverride'
import { saveTenantAiFlyerBrandGuidelines } from '@server/utils/aiFlyer/saveTenantAiFlyerBrandGuidelines'

/**
 * Tenant: override AI flyer brand guidelines. Only `aiFlyerBrandGuidelines` is read —
 * provider, model, and API key in the body are ignored (superadmin-only).
 */
export default defineEventHandler(async (event) => {
  const { dbName } = await requireTenantAiFlyerBrandOverride(event)
  const body = (await readBody<{ aiFlyerBrandGuidelines?: unknown }>(event)) ?? {}
  if (!Object.prototype.hasOwnProperty.call(body, 'aiFlyerBrandGuidelines')) {
    throw createError({ statusCode: 400, message: 'aiFlyerBrandGuidelines is required' })
  }

  try {
    const aiFlyerBrandGuidelines = await saveTenantAiFlyerBrandGuidelines(
      dbName,
      body.aiFlyerBrandGuidelines
    )
    return { ok: true, aiFlyerBrandGuidelines }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('[tenantAiFlyerBrand] save failed', { dbName, error: message })
    throw createError({ statusCode: 500, message: 'Could not save brand settings' })
  }
})
