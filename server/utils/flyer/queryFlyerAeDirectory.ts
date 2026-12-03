import type { Model } from 'mongoose'
import { tenantUserEmailFromAuth } from '@server/tenant/registry-auth'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { FLYER_AE_DIRECTORY_LIMIT } from '~~/shared/constants/flyerAePrintSource'
import type { FlyerAeDirectoryEntry } from '~~/shared/types/flyerAePrint'
import {
  buildFlyerAeDirectoryEntries,
  toFlyerAeDirectoryEntry,
  type FlyerAeDirectoryRow
} from './buildFlyerAeDirectoryEntries'
import { buildFlyerAeDirectoryPipeline, FLYER_AE_DIRECTORY_BASE_FILTER } from './flyerAeDirectoryPipeline'

function scopedFilter(auth: unknown): Record<string, unknown> {
  return mergeTenantOwnerEmailScopeFilter(FLYER_AE_DIRECTORY_BASE_FILTER, auth)
}

/** AEs (CRM contact owners) the session may print for — same owner scope as Contacts. */
export async function listFlyerAeDirectory(
  Contact: Model<unknown>,
  auth: unknown
): Promise<FlyerAeDirectoryEntry[]> {
  const rows = await Contact.aggregate<FlyerAeDirectoryRow>(
    buildFlyerAeDirectoryPipeline(scopedFilter(auth), { limit: FLYER_AE_DIRECTORY_LIMIT })
  )
  return buildFlyerAeDirectoryEntries(rows, tenantUserEmailFromAuth(auth))
}

/** One AE by email, or null when they are not a contact owner within the session's scope. */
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
  return row ? toFlyerAeDirectoryEntry(row) : null
}
