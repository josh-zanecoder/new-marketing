import { createError } from 'h3'
import { isTenantApiKeyAuthContext } from '@server/tenant/registry-auth'
import type { RecipientListMembershipScope } from '@server/types/tenant/recipientList.model'
import { marketingAudienceOwnerEmailsFromAuth } from '@server/utils/auth/marketingAudienceFromAuth'

/**
 * Scope persisted on a recipient list.
 *
 * - Firebase / no API-key filter → `tenant`.
 * - Loan-officer lists permission ON: exactly the rule the contact endpoints use
 *   (`marketingAudienceOwnerEmailsFromAuth`), so a loan officer or assistant is limited to their
 *   own contacts even when their session is flagged tenant-wide.
 * - Permission OFF (classic handoff): unchanged. A tenant-wide session, or an API key with no
 *   `contactOwnerScope` (a server-side integration key), is `tenant`; a session that carries
 *   `contactOwnerScope` is `owner_emails`.
 */
export function recipientListMembershipScopeFromAuth(auth: unknown): RecipientListMembershipScope {
  if (!isTenantApiKeyAuthContext(auth)) return 'tenant'
  if (auth.allowTenantLoRecipientLists === true) {
    return marketingAudienceOwnerEmailsFromAuth(auth) === null ? 'tenant' : 'owner_emails'
  }
  if (auth.tenantWideContacts === true) return 'tenant'
  return auth.contactOwnerScope?.length ? 'owner_emails' : 'tenant'
}

/** Owner emails stored on an `owner_emails` list (lower-cased, de-duplicated). */
export function recipientListMembershipOwnerEmailsFromAuth(auth: unknown): string[] {
  if (!isTenantApiKeyAuthContext(auth)) return []
  const emails = marketingAudienceOwnerEmailsFromAuth(auth)
  if (emails === null) return []
  return [...new Set(emails.map((e) => e.trim().toLowerCase()).filter(Boolean))]
}

/**
 * A list limited to owners but with no owner emails matches nobody today and, once stored, would be
 * rebuilt without a session (where an empty owner list is not enforced). Refuse to save it instead
 * of letting it widen later.
 */
export function assertRecipientListHasContactAccess(scope: {
  membershipScope: RecipientListMembershipScope
  membershipOwnerEmails: readonly string[]
}): void {
  if (scope.membershipScope === 'owner_emails' && scope.membershipOwnerEmails.length === 0) {
    throw createError({
      statusCode: 403,
      message: 'Your account has no contacts assigned, so a recipient list cannot be built from it'
    })
  }
}
