/**
 * Registry `clients.allowTenantCampaigns`.
 * When true (or missing), tenant marketing shows Campaigns in the sidebar and pages.
 * Explicit `false` hides them. Shared campaign APIs stay available for Custom Marketing
 * and other flows. Status Automation keeps its own flag.
 *
 * Default ON so existing tenants are unchanged until a superadmin turns it off.
 */
export function parseAllowTenantCampaigns(raw: unknown): boolean {
  return raw !== false
}
