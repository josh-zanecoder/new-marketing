/**
 * Registry `clients.allowTenantRecipientList`.
 * When true (or missing), tenant marketing shows Recipient list in the sidebar and pages.
 * Explicit `false` hides them. Shared recipient-list APIs stay available for Campaigns
 * and Custom Marketing.
 *
 * Default ON so existing tenants are unchanged until a superadmin turns it off.
 * Independent of `allowTenantLoRecipientLists` (LO-list features).
 */
export function parseAllowTenantRecipientList(raw: unknown): boolean {
  return raw !== false
}
