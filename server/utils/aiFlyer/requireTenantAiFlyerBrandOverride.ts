import type { H3Event } from 'h3'
import { requireTenantAiFlyers } from '@server/utils/aiFlyer/requireTenantAiFlyers'
import { requireMarketingFlyersPermission } from '@server/utils/flyer/requireMarketingFlyersPermission'
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import { parseAllowTenantAiFlyerBrandOverride } from '~~/shared/allowTenantAiFlyerBrandOverride'
import { AI_FLYER_BRAND_OVERRIDE_DISABLED_MESSAGE } from '~~/shared/constants/aiFlyerBrandOverrideCopy'
import { MARKETING_FLYERS_AI_CONFIG_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'

/**
 * Tenant brand override gate: AI flyers ON + superadmin brand-override flag ON +
 * CRM/retail `marketing:flyers:ai-config` (when the session carries a permission snapshot).
 */
export async function requireTenantAiFlyerBrandOverride(
  event: H3Event & { context: { auth?: unknown } }
): Promise<{ dbName: string; registryDoc: RegistryTenantDoc }> {
  const { dbName, registryDoc } = await requireTenantAiFlyers(event)
  if (!parseAllowTenantAiFlyerBrandOverride(registryDoc.allowTenantAiFlyerBrandOverride)) {
    throw createError({ statusCode: 403, message: AI_FLYER_BRAND_OVERRIDE_DISABLED_MESSAGE })
  }
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_AI_CONFIG_PERMISSION)
  return { dbName, registryDoc }
}
