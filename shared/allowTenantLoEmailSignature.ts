/**
 * Registry `clients.allowTenantLoEmailSignature`.
 * When true, campaign emails append an LO signature for the From sender.
 * Missing/unknown → false (no signature, current default).
 */
export function parseAllowTenantLoEmailSignature(raw: unknown): boolean {
  return raw === true
}
