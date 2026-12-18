/**
 * Registry `clients.allowTenantAiFlyerComplianceAssets`.
 * When true, the tenant can use fixed AI flyer brand logo and compliance footer assets
 * so company logo, Equal Housing, NMLS, licenses, and disclaimer stay consistent.
 * Missing/unknown → false (off by default).
 */
export function parseAllowTenantAiFlyerComplianceAssets(raw: unknown): boolean {
  return raw === true
}
