/**
 * Registry `clients.allowTenantEditTextAdminOnly`.
 * When true, only the CRM Admin role can edit email templates.
 * Missing/unknown → false, so editing follows template ownership.
 */
export function parseAllowTenantEditTextAdminOnly(raw: unknown): boolean {
  return raw === true
}
