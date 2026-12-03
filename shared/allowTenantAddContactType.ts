/**
 * Registry `clients.allowTenantAddContactType`.
 * When true, tenant marketing can create new contact types (for example "Realtor") from the
 * Add contact form. Types set up by the superadmin are unchanged.
 * Missing/unknown → false (only superadmin-managed contact types).
 */
export function parseAllowTenantAddContactType(raw: unknown): boolean {
  return raw === true
}
