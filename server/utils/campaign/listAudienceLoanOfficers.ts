import type { Model } from 'mongoose'
import type { RegisteredTenantAuthContext } from '@server/tenant/registry-auth'
import { marketingAudienceOwnerEmailsFromAuth } from '@server/utils/auth/marketingAudienceFromAuth'
import {
  displayNameFromParts,
  isAllowedSelectedCampaignSenderEmail,
  listCampaignSenderCandidates,
  type CampaignSenderCandidate
} from '@server/utils/campaign/listCampaignSenderCandidates'

export type AudienceLoanOfficer = {
  email: string
  name: string
}

type DirectoryRow = {
  email?: string
  firstName?: string
  lastName?: string
  displayName?: string
  deletedAt?: Date | null
}

type DirectoryModel = Model<DirectoryRow>

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function toAudienceRow(c: CampaignSenderCandidate): AudienceLoanOfficer {
  return { email: c.email, name: c.displayName || c.email }
}

/**
 * Advanced Recipient Filtering Assign LO list.
 * Prefers the synced Retail loan-officer directory (all active broker-role users,
 * including multi-role). Falls back to contact owners when the directory is empty.
 */
export async function listAudienceLoanOfficers(
  LoanOfficerDirectory: DirectoryModel,
  Contact: Parameters<typeof listCampaignSenderCandidates>[0],
  auth: RegisteredTenantAuthContext,
  options?: { q?: string; limit?: number }
): Promise<AudienceLoanOfficer[]> {
  const q = String(options?.q ?? '')
    .trim()
    .toLowerCase()
  const limitRaw = options?.limit
  const limit =
    typeof limitRaw === 'number' && Number.isFinite(limitRaw)
      ? Math.min(Math.max(Math.floor(limitRaw), 1), 100)
      : 100

  const scopeEmails = marketingAudienceOwnerEmailsFromAuth(auth)
  if (scopeEmails && !scopeEmails.length) return []

  const match: Record<string, unknown> = {
    deletedAt: null,
    email: { $type: 'string', $ne: '' }
  }
  if (scopeEmails) {
    match.email = { $in: scopeEmails }
  }
  if (q) {
    const re = escapeRegex(q)
    match.$or = [
      { email: { $regex: re, $options: 'i' } },
      { firstName: { $regex: re, $options: 'i' } },
      { lastName: { $regex: re, $options: 'i' } },
      { displayName: { $regex: re, $options: 'i' } }
    ]
  }

  const rows = await LoanOfficerDirectory.find(match)
    .select({ email: 1, firstName: 1, lastName: 1, displayName: 1 })
    .sort({ displayName: 1, email: 1 })
    .limit(limit)
    .lean<DirectoryRow[]>()

  if (rows.length) {
    return rows
      .map((row) => {
        const email = String(row.email || '')
          .trim()
          .toLowerCase()
        if (!email) return null
        const firstName = String(row.firstName || '').trim()
        const lastName = String(row.lastName || '').trim()
        const displayName =
          String(row.displayName || '').trim() ||
          displayNameFromParts(firstName, lastName, email)
        return { email, name: displayName }
      })
      .filter((row): row is AudienceLoanOfficer => Boolean(row))
  }

  const fallback = await listCampaignSenderCandidates(Contact, auth, { q, limit })
  return fallback.map(toAudienceRow)
}

/** True when email is in the synced LO directory (active) or allowed as a campaign sender. */
export async function isAllowedAudienceLoanOfficerEmail(
  LoanOfficerDirectory: DirectoryModel,
  Contact: Parameters<typeof listCampaignSenderCandidates>[0],
  auth: RegisteredTenantAuthContext,
  email: string
): Promise<boolean> {
  const normalized = String(email || '')
    .trim()
    .toLowerCase()
  if (!normalized) return false

  const scopeEmails = marketingAudienceOwnerEmailsFromAuth(auth)
  if (scopeEmails && !scopeEmails.includes(normalized)) return false

  const inDirectory = await LoanOfficerDirectory.exists({
    email: normalized,
    deletedAt: null
  })
  if (inDirectory) return true

  return isAllowedSelectedCampaignSenderEmail(Contact, auth, normalized)
}
