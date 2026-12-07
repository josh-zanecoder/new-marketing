/**
 * Registry `clients.allowTenantContacts`.
 * When true (or missing), tenant marketing shows Contacts in the sidebar and page.
 * Explicit `false` hides them. Shared contact APIs stay available for Campaigns,
 * Recipient lists, and related flows. Independent of Add contact types.
 *
 * Default ON so existing tenants are unchanged until a superadmin turns it off.
 */
export function parseAllowTenantContacts(raw: unknown): boolean {
  return raw !== false
}
