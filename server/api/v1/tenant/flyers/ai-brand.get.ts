import { requireTenantAiFlyerBrandOverride } from '@server/utils/aiFlyer/requireTenantAiFlyerBrandOverride'
import { parseAiFlyerBrandGuidelines } from '~~/shared/utils/parseAiFlyerBrandGuidelines'

/** Tenant: current AI flyer brand guidelines (never provider / model / key). */
export default defineEventHandler(async (event) => {
  const { registryDoc } = await requireTenantAiFlyerBrandOverride(event)
  return {
    ok: true,
    aiFlyerBrandGuidelines: parseAiFlyerBrandGuidelines(registryDoc.aiFlyerBrandGuidelines)
  }
})
