import { getRegistryConnection } from '@server/lib/mongoose'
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
  const guidelines = parseAiFlyerBrandGuidelines(raw)
  const update = isAiFlyerBrandGuidelinesConfigured(guidelines)
    ? { $set: { aiFlyerBrandGuidelines: guidelines } }
    : { $unset: { aiFlyerBrandGuidelines: '' as const } }

  const registry = await getRegistryConnection()
  await registry.collection('clients').updateOne({ dbName }, update)
  return guidelines
}
