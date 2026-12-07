/**
 * Registry `clients.allowTenantCustomMarketing`.
 * When true (or missing), tenant marketing shows Custom Marketing in the sidebar and page.
 * Explicit `false` hides it and blocks the Custom Marketing image upload API.
 *
 * Default ON so existing tenants are unchanged until a superadmin turns it off.
 */
export function parseAllowTenantCustomMarketing(raw: unknown): boolean {
  return raw !== false
}
