/**
 * Used when a tenant turns on Admin-only email template editing.
 * Sessions without a CRM role (Firebase tenant login, API-key integrations)
 * keep the existing ownership write rule.
 */
export function isAdminEmailTemplateEditorRole(role: string | null | undefined): boolean {
  const normalized = String(role ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
  return normalized === 'admin' || normalized === 'administrator'
}

export function sessionMayEditEmailTemplates(auth: unknown): boolean {
  if (!auth || typeof auth !== 'object') return false
  const role = (auth as { tenantUserRole?: unknown }).tenantUserRole
  if (typeof role !== 'string' || !role.trim()) return true
  return isAdminEmailTemplateEditorRole(role)
}
