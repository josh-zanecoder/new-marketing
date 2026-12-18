import type { H3Event } from 'h3'
import { requireTenantAiFlyers } from '@server/utils/aiFlyer/requireTenantAiFlyers'
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import { parseAllowTenantAiFlyerComplianceAssets } from '~~/shared/allowTenantAiFlyerComplianceAssets'
import { AI_FLYER_COMPLIANCE_ASSETS_DISABLED_MESSAGE } from '~~/shared/constants/aiFlyerComplianceAssetsCopy'

/**
 * Gate for fixed AI flyer logo/footer compliance assets:
 * AI flyers ON + superadmin `allowTenantAiFlyerComplianceAssets` ON.
 */
export async function requireTenantAiFlyerComplianceAssets(
  event: H3Event & { context: { auth?: unknown } }
): Promise<{ dbName: string; registryDoc: RegistryTenantDoc }> {
  const { dbName, registryDoc } = await requireTenantAiFlyers(event)
  if (!parseAllowTenantAiFlyerComplianceAssets(registryDoc.allowTenantAiFlyerComplianceAssets)) {
    throw createError({
      statusCode: 403,
      message: AI_FLYER_COMPLIANCE_ASSETS_DISABLED_MESSAGE
    })
  }
  return { dbName, registryDoc }
}
