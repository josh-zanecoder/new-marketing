/**
 * Registry `clients.allowTenantAnalytics`.
 * When true (or missing), tenant marketing shows Marketing Analytics in the sidebar and page.
 * Explicit `false` hides it. Shared tracking APIs stay under the Tracking flag.
 *
 * Default ON so existing tenants are unchanged until a superadmin turns it off.
 */
export function parseAllowTenantAnalytics(raw: unknown): boolean {
  return raw !== false
}
