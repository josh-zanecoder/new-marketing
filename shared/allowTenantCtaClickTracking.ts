/**
 * Registry `clients.allowTenantCtaClickTracking`.
 * When true, a campaign shows each button's clicks and who clicked it.
 * Missing/unknown → false. Click addresses are still stored either way.
 */
export function parseAllowTenantCtaClickTracking(raw: unknown): boolean {
  return raw === true
}
