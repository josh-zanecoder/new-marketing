/**
 * Corrected loan officer for Advanced Recipient Filtering tenants.
 *
 * Retail keeps sending `ownerEmail` / `ownerId` / ... as the borrower's own broker. For a borrower
 * with no broker it also sends `audienceOwner*`: the loan officer Retail's Borrowers list shows.
 *
 * Only tenants with Advanced Recipient Filtering use it, by promoting `audienceOwner*` into the
 * `owner*` fields. Every other company never reads the permission and keeps today's behavior.
 */
import type { Connection } from 'mongoose'
import { isAdvancedRecipientFilteringEnabledForConnection } from '@server/utils/recipient/advancedRecipientFilteringFeature'

const OWNER_FROM_AUDIENCE: ReadonlyArray<readonly [string, string]> = [
  ['audienceOwnerId', 'ownerId'],
  ['audienceOwnerEmail', 'ownerEmail'],
  ['audienceOwnerFirstName', 'ownerFirstName'],
  ['audienceOwnerLastName', 'ownerLastName'],
  ['audienceOwnerPhone', 'ownerPhone']
]

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** True when the event has a corrected owner and no broker of its own. */
export function hasAudienceOwnerToPromote(metadata: Record<string, unknown> | null | undefined): boolean {
  if (!metadata) return false
  return text(metadata.ownerEmail) === '' && text(metadata.audienceOwnerEmail) !== ''
}

/**
 * Copy `audienceOwner*` into `owner*`. A borrower's own broker is never replaced. Returns the same
 * object when there is nothing to do, and never mutates its input.
 */
export function promoteAudienceOwner(metadata: Record<string, unknown>): Record<string, unknown> {
  if (!hasAudienceOwnerToPromote(metadata)) return metadata
  const next: Record<string, unknown> = { ...metadata }
  for (const [from, to] of OWNER_FROM_AUDIENCE) {
    const value = text(metadata[from])
    if (value) next[to] = value
  }
  return next
}

/**
 * Whether this tenant should promote. The permission is only read when an event actually carries a
 * corrected owner, so other companies' events cost nothing extra.
 */
export async function shouldPromoteAudienceOwner(
  tenantConn: Pick<Connection, 'name'>,
  metadatas: ReadonlyArray<Record<string, unknown> | null | undefined>
): Promise<boolean> {
  if (!metadatas.some(hasAudienceOwnerToPromote)) return false
  return isAdvancedRecipientFilteringEnabledForConnection(tenantConn)
}
