/**
 * Registry `clients.allowTenantEditTextGrapes`.
 * When true (and Edit text is on), template Edit opens GrapesJS.
 * Does not enable the sidebar Email builder. Missing/unknown → false.
 */
export function parseAllowTenantEditTextGrapes(raw: unknown): boolean {
  return raw === true
}
