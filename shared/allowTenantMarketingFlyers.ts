/**
 * Registry `clients.allowTenantMarketingFlyers`.
 * When true, tenant marketing shows the Marketing Flyers page and sidebar item
 * (subject to CRM role permissions).
 * Missing/unknown → false.
 */
export function parseAllowTenantMarketingFlyers(raw: unknown): boolean {
  return raw === true
}
