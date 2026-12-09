/**
 * Registry `clients.allowTenantRequireAiFlyerApproval`.
 * When true, AI-created / AI-revised flyers start as pending until an approver approves.
 * Uploads are unchanged. Missing/unknown → false.
 */
export function parseAllowTenantRequireAiFlyerApproval(raw: unknown): boolean {
  return raw === true
}