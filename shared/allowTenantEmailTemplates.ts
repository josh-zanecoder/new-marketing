/**
 * Registry `clients.allowTenantEmailTemplates`.
 * When true (or missing), tenant marketing shows Email templates in the sidebar
 * and the library / add-edit pages.
 * Explicit `false` hides them. Shared email-template APIs stay available for
 * Campaigns, Custom Marketing, and builders. Approvals and Template categories
 * keep their own flags.
 *
 * Default ON so existing tenants are unchanged until a superadmin turns it off.
 */
export function parseAllowTenantEmailTemplates(raw: unknown): boolean {
  return raw !== false
}
