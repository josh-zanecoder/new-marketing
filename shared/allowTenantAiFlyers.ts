/**
 * Registry `clients.allowTenantAiFlyers`.
 * When true, tenant marketing may create flyers with AI (subject to CRM role
 * permissions and a configured provider API key).
 * Missing/unknown → false.
 */
export function parseAllowTenantAiFlyers(raw: unknown): boolean {
  return raw === true
}
