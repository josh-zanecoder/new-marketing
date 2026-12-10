/**
 * Registry `clients.allowTenantAiFlyerBrandOverride`.
 * When true, tenant users with `marketing:flyers:ai-config` may edit the AI flyer brand
 * guidelines (name, logo, fonts, colors, notes, compliance) from Create with AI.
 * Provider, model, and API key stay superadmin-only. Missing/unknown → false.
 */
export function parseAllowTenantAiFlyerBrandOverride(raw: unknown): boolean {
  return raw === true
}
