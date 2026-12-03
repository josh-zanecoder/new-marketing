import type { Model } from 'mongoose'
import { isTenantApiKeyAuthContext, tenantUserEmailFromAuth } from '@server/tenant/registry-auth'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { FLYER_AE_DIRECTORY_LIMIT } from '~~/shared/constants/flyerAePrintSource'
import type { FlyerAeDirectoryEntry } from '~~/shared/types/flyerAePrint'
import {
  buildFlyerAeDirectoryEntries,
  toFlyerAeDirectoryEntry,
  type FlyerAeDirectoryRow
} from './buildFlyerAeDirectoryEntries'
import { buildFlyerAeDirectoryPipeline, FLYER_AE_DIRECTORY_BASE_FILTER } from './flyerAeDirectoryPipeline'
import { mergeFlyerAeDirectoryEntries, mergeFlyerAeDirectoryEntry } from './mergeFlyerAeDirectoryEntries'

function scopedFilter(auth: unknown): Record<string, unknown> {
  return mergeTenantOwnerEmailScopeFilter(FLYER_AE_DIRECTORY_BASE_FILTER, auth)
}

/** AEs the CRM handed off with the session (`aes` claim); empty on legacy sessions. */
function handoffAesFromAuth(auth: unknown): FlyerAeDirectoryEntry[] {
  return isTenantApiKeyAuthContext(auth) ? (auth.handoffAes ?? []) : []
}

/**
 * AEs the session may print for: the CRM handoff list (real names / phones) plus contact
 * owners in the same owner scope as Contacts (fills gaps; the only source on legacy sessions).
 */
export async function listFlyerAeDirectory(
  Contact: Model<unknown>,
  auth: unknown
): Promise<FlyerAeDirectoryEntry[]> {
  const rows = await Contact.aggregate<FlyerAeDirectoryRow>(
    buildFlyerAeDirectoryPipeline(scopedFilter(auth), { limit: FLYER_AE_DIRECTORY_LIMIT })
  )
  const scanned = buildFlyerAeDirectoryEntries(rows, '')
  return mergeFlyerAeDirectoryEntries(handoffAesFromAuth(auth), scanned, tenantUserEmailFromAuth(auth))
}

/** One AE by email, or null when neither the CRM handoff nor the contact owners in scope include them. */
export async function findFlyerAeDirectoryEntry(
  Contact: Model<unknown>,
  auth: unknown,
  email: string
): Promise<FlyerAeDirectoryEntry | null> {
  const normalized = email.trim().toLowerCase()
  if (!normalized) return null
  const [row] = await Contact.aggregate<FlyerAeDirectoryRow>(
    buildFlyerAeDirectoryPipeline(scopedFilter(auth), { limit: 1, email: normalized })
  )
  const handoff = handoffAesFromAuth(auth).find((entry) => entry.email === normalized)
  return mergeFlyerAeDirectoryEntry(normalized, handoff, row ? toFlyerAeDirectoryEntry(row) : null)
}
