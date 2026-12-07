/**
 * Registry `clients.allowTenantTemplateCategories`.
 * When true (or missing), tenant marketing shows Template categories in the sidebar and page.
 * Explicit `false` hides it and blocks category create/update/delete APIs.
 * Category list GET stays available so Email templates and Flyers keep working.
 *
 * Default ON so existing tenants are unchanged until a superadmin turns it off.
 */
export function parseAllowTenantTemplateCategories(raw: unknown): boolean {
  return raw !== false
}
