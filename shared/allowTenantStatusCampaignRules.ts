import { isFullAccessMarketingRole, isLoanOfficerLikeRole } from './marketingAudienceAccess'

/**
 * Registry `clients.allowTenantStatusCampaignRules`.
 * Only an exact boolean `true` turns status-based campaign rules on.
 */
export function parseAllowTenantStatusCampaignRules(raw: unknown): boolean {
  return raw === true
}

/**
 * Temporary role gate: only Marketing and Operations Manager (OM) roles may use
 * Status Automation in CRM-embedded sessions (disabled for LO, LOA, and other roles).
 * Direct tenant sessions without a CRM role remain allowed.
 */
export function canRoleUseStatusCampaignRules(role: string | null | undefined): boolean {
  const trimmed = typeof role === 'string' ? role.trim() : ''
  if (!trimmed) return true
  if (isLoanOfficerLikeRole(trimmed)) return false
  return isFullAccessMarketingRole(trimmed)
}
