import { getRegistryConnection } from '@server/lib/mongoose'
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import { gateAiFlyerComplianceFooter } from '~~/shared/utils/gateAiFlyerComplianceFooter'
import {
  isAiFlyerBrandGuidelinesConfigured,
  parseAiFlyerBrandGuidelines,
  type AiFlyerBrandGuidelines
} from '~~/shared/utils/parseAiFlyerBrandGuidelines'

/**
 * Replace only `aiFlyerBrandGuidelines` on the tenant registry row.
 * Provider, model, and API key fields are never touched here.
 */
export async function saveTenantAiFlyerBrandGuidelines(
  dbName: string,
  raw: unknown
): Promise<AiFlyerBrandGuidelines> {
  const registry = await getRegistryConnection()
  const existing = (await registry
    .collection('clients')
    .findOne(
      { dbName },
      { projection: { aiFlyerBrandGuidelines: 1, allowTenantAiFlyerComplianceAssets: 1 } }
    )) as RegistryTenantDoc | null

  const guidelines = gateAiFlyerComplianceFooter(
    parseAiFlyerBrandGuidelines(raw),
    existing?.aiFlyerBrandGuidelines,
    existing?.allowTenantAiFlyerComplianceAssets
  )
  const update = isAiFlyerBrandGuidelinesConfigured(guidelines)
    ? { $set: { aiFlyerBrandGuidelines: guidelines } }
    : { $unset: { aiFlyerBrandGuidelines: '' as const } }

  await registry.collection('clients').updateOne({ dbName }, update)
  return guidelines
}
