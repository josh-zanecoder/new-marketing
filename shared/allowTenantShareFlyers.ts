/**
 * Registry `clients.allowTenantShareFlyers`.
 * When true, Marketing may email flyers to contacts (subject to CRM `marketing:flyers:share`).
 * Missing/unknown → false.
 */
export function parseAllowTenantShareFlyers(raw: unknown): boolean {
  return raw === true
}
