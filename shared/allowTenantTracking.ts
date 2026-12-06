/**
 * Registry `clients.allowTenantTracking`.
 * When true (or missing), tenant marketing shows Tracking in the sidebar and page.
 * Explicit `false` hides it and blocks tenant tracking APIs.
 *
 * Default ON so existing tenants are unchanged until a superadmin turns Tracking off.
 */
export function parseAllowTenantTracking(raw: unknown): boolean {
  return raw !== false
}
