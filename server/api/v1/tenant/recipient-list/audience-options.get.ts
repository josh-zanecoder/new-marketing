import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { requireTenantAdvancedRecipientFiltering } from '@server/utils/requireTenantAdvancedRecipientFiltering'
import { listAudienceLoanOfficers } from '@server/utils/campaign/listAudienceLoanOfficers'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { withMarketableContactFilter } from '@server/utils/contact/marketableContact'
import { isLendingQbStatusEnabledForDb } from '@server/utils/recipient/lendingQbStatusFeature'
import {
  AUDIENCE_STATUS_LOAN_APPLICATION,
  AUDIENCE_STATUS_NO_LOAN_STATUS,
  HAS_APPLICATION_NUMBER_CLAUSE,
  NO_APPLICATION_NUMBER_CLAUSE,
  NO_LOAN_STATUS_CLAUSE
} from '@server/utils/recipient/audienceStatusScope'
import {
  MARKETING_STATUS_CATEGORIES,
  marketingStatusCategoryOf,
  type MarketingStatusCategoryKey
} from '~~/shared/marketingStatusCategories'
import {
  LENDINGQB_STANDARD_STATUSES,
  canonicalLendingQbStatusKey,
  lendingQbCategoryOfKey,
  lendingQbStatusToken
} from '~~/shared/lendingQbStatusCategories'

const MAX_STATUS_OPTIONS = 100
const MAX_UNMAPPED_STATUSES = 25

/**
 * Advanced Recipient Filtering pickers.
 * - `loanOfficers`: active Retail loan officers (broker role, including multi-role), searchable with `q`.
 *   Falls back to contact owners until the LO directory has been synced.
 * - `statuses`: the predefined marketing categories (New & Active Leads, Active Borrowers, Past
 *   Clients, Inactive Leads, On Hold) with how many of the caller's marketable contacts fall in each.
 *   By default contacts are placed by keyword rule on their borrower status
 *   (`marketingStatusCategoryOf`). When the tenant's LendingQB toggle is ON, contacts are placed
 *   only by an exact lookup of their synced LendingQB loan status (same semantics as the audience
 *   filter); contacts without one are not counted in any category — there is no fallback to the
 *   CRM borrower status.
 * - `statuses[].children` (LendingQB toggle ON only): the specific statuses inside each category
 *   (`loanstatus:<status>` tokens) with their own counts, so a campaign can target one status such
 *   as "New Lead" instead of the whole group. The standard statuses always show; any other status
 *   found on contacts shows under the category it maps to.
 * - `source`: which rule set produced the counts (`borrower-status` | `lendingqb`).
 * - `unmappedLoanStatuses`: LendingQB statuses that match no category (e.g. "Legacy Record"),
 *   only when the toggle is ON, so Operations can confirm where they belong.
 */
export default defineEventHandler(async (event) => {
  const { auth, dbName } = await requireTenantAdvancedRecipientFiltering(event)

  const query = getQuery(event)
  const q = String(query.q ?? '').trim()
  const limitRaw = Number(query.limit)
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(Math.floor(limitRaw), 1), 100) : 100

  const conn = await getTenantConnectionFromEvent(event)
  const { Contact, LoanOfficerDirectory } = getTenantClientModels(conn)
  const lendingQb = await isLendingQbStatusEnabledForDb(dbName)

  const scoped = (extra: Record<string, unknown>) =>
    mergeTenantOwnerEmailScopeFilter(withMarketableContactFilter(extra), auth) as Record<
      string,
      unknown
    >

  const [candidates, statusRows, loanRows, loanApplicationCount, noLoanStatusCount] = await Promise.all([
    listAudienceLoanOfficers(
      LoanOfficerDirectory as unknown as Parameters<typeof listAudienceLoanOfficers>[0],
      Contact as unknown as Parameters<typeof listAudienceLoanOfficers>[1],
      auth,
      { q, limit }
    ),
    lendingQb
      ? Promise.resolve([] as Array<{ _id: string; n: number }>)
      : Contact.aggregate<{ _id: string; n: number }>([
          { $match: scoped({ status: { $type: 'string', $ne: '' } }) },
          { $group: { _id: { $toLower: { $trim: { input: '$status' } } }, n: { $sum: 1 } } },
          { $match: { _id: { $ne: '' } } },
          { $sort: { n: -1, _id: 1 } },
          { $limit: MAX_STATUS_OPTIONS }
        ]),
    lendingQb
      ? Contact.aggregate<{ _id: string; label: string; n: number }>([
          { $match: scoped({ loanStatusKey: { $type: 'string', $ne: '' } }) },
          { $group: { _id: '$loanStatusKey', label: { $first: '$loanStatus' }, n: { $sum: 1 } } },
          { $sort: { n: -1, _id: 1 } },
          { $limit: MAX_STATUS_OPTIONS }
        ])
      : Promise.resolve([] as Array<{ _id: string; label: string; n: number }>),
    lendingQb
      ? Contact.countDocuments(
          scoped({ $and: [NO_LOAN_STATUS_CLAUSE, HAS_APPLICATION_NUMBER_CLAUSE] })
        )
      : Promise.resolve(0),
    lendingQb
      ? Contact.countDocuments(
          scoped({ $and: [NO_LOAN_STATUS_CLAUSE, NO_APPLICATION_NUMBER_CLAUSE] })
        )
      : Promise.resolve(0)
  ])

  const categoryCounts = new Map<string, number>()
  for (const row of statusRows) {
    const key = marketingStatusCategoryOf(row._id)
    if (key) categoryCounts.set(key, (categoryCounts.get(key) ?? 0) + row.n)
  }

  const unmappedLoanStatuses: Array<{ status: string; count: number }> = []
  /** Per canonical status: contacts that have it, and the label LendingQB uses for it. */
  const statusCounts = new Map<string, { count: number; label: string }>()
  for (const row of loanRows) {
    const key = lendingQbCategoryOfKey(row._id)
    if (key) {
      categoryCounts.set(key, (categoryCounts.get(key) ?? 0) + row.n)
      const canonical = canonicalLendingQbStatusKey(row._id)
      const entry = statusCounts.get(canonical) ?? { count: 0, label: String(row.label || row._id).trim() }
      entry.count += row.n
      statusCounts.set(canonical, entry)
    } else if (unmappedLoanStatuses.length < MAX_UNMAPPED_STATUSES) {
      unmappedLoanStatuses.push({ status: row.label || row._id, count: row.n })
    }
  }

  /** The specific statuses of one category: the standard list first, then any other seen on contacts. */
  const childrenOf = (categoryKey: MarketingStatusCategoryKey) => {
    const out: Array<{ value: string; label: string; count: number }> = []
    const seen = new Set<string>()
    for (const label of LENDINGQB_STANDARD_STATUSES[categoryKey]) {
      const canonical = canonicalLendingQbStatusKey(label)
      seen.add(canonical)
      out.push({
        value: lendingQbStatusToken(label),
        label,
        count: statusCounts.get(canonical)?.count ?? 0
      })
    }
    for (const [canonical, entry] of statusCounts) {
      if (seen.has(canonical) || lendingQbCategoryOfKey(canonical) !== categoryKey) continue
      out.push({ value: lendingQbStatusToken(canonical), label: entry.label, count: entry.count })
    }
    return out
  }

  return {
    loanOfficers: candidates.map((c) => ({ email: c.email, name: c.name })),
    source: lendingQb ? 'lendingqb' : 'borrower-status',
    statuses: [
      ...MARKETING_STATUS_CATEGORIES.map((category) => ({
        value: category.token,
        label: category.label,
        count: categoryCounts.get(category.key) ?? 0,
        ...(lendingQb ? { children: childrenOf(category.key) } : {})
      })),
      ...(lendingQb
        ? [
            {
              value: AUDIENCE_STATUS_LOAN_APPLICATION,
              label: 'Loan application',
              count: loanApplicationCount
            },
            {
              value: AUDIENCE_STATUS_NO_LOAN_STATUS,
              label: 'No loan status',
              count: noLoanStatusCount
            }
          ]
        : [])
    ],
    ...(lendingQb ? { unmappedLoanStatuses } : {})
  }
})
