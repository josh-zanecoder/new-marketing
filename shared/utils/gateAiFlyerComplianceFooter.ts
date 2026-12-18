import { parseAllowTenantAiFlyerComplianceAssets } from '../allowTenantAiFlyerComplianceAssets'
import {
  parseAiFlyerBrandGuidelines,
  type AiFlyerBrandGuidelines
} from './parseAiFlyerBrandGuidelines'

/**
 * The compliance footer can only be set or cleared while the tenant's
 * `allowTenantAiFlyerComplianceAssets` flag is on; otherwise the stored
 * footer is kept as-is.
 */
export function gateAiFlyerComplianceFooter(
  next: AiFlyerBrandGuidelines,
  existingRaw: unknown,
  allowComplianceAssets: unknown
): AiFlyerBrandGuidelines {
  if (parseAllowTenantAiFlyerComplianceAssets(allowComplianceAssets)) return next
  return { ...next, footer: parseAiFlyerBrandGuidelines(existingRaw).footer }
}
