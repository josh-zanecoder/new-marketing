import {
  LENDINGQB_STANDARD_STATUSES,
  canonicalLendingQbStatusKey,
  lendingQbCanonicalFromToken,
  lendingQbStatusDisplayLabel,
  lendingQbStatusToken
} from '../lendingQbStatusCategories'
import { MARKETING_STATUS_CATEGORIES } from '../marketingStatusCategories'

/** Filter value for contacts that have no loan status at all. */
export const LOAN_STATUS_FILTER_NONE = '__none__'
/**
 * Filter value for contacts with no loan status but a loan application number (Advanced Recipient
 * Filtering tenants only). Same meaning as the campaign `special:loan_application` audience status.
 */
export const LOAN_STATUS_FILTER_LOAN_APPLICATION = '__loan_application__'

/**
 * `loanApplication: true` (Advanced Recipient Filtering) adds the "Loan application" option and makes
 * "No loan status" exclude contacts that have an application number. Default `false` keeps the old list.
 */
export interface LoanStatusFilterMode {
  loanApplication?: boolean
}

export interface LoanStatusFilterOption {
  value: string
  label: string
  /** Contacts in the loaded list that match this option. */
  count: number
  /** The specific statuses inside a group (only groups have these). */
  children?: LoanStatusFilterOption[]
}

export interface LoanStatusFilterRow {
  loanStatus?: string | null
  loanStatusCategory?: string | null
  applicationNumber?: string | null
}

/**
 * Loan status filter: "All", each marketing group (with its specific statuses nested under it),
 * then "No loan status". Every standard status is listed even when nobody has it yet; other
 * statuses seen on contacts are added under the group they belong to.
 */
export function buildLoanStatusFilterOptions(
  rows: readonly LoanStatusFilterRow[],
  mode: LoanStatusFilterMode = {}
): LoanStatusFilterOption[] {
  const perCategory = new Map<string, Map<string, LoanStatusFilterOption>>()
  const categoryCount = new Map<string, number>()
  let withoutStatus = 0
  let loanApplicationCount = 0

  for (const category of MARKETING_STATUS_CATEGORIES) {
    const statuses = new Map<string, LoanStatusFilterOption>()
    for (const label of LENDINGQB_STANDARD_STATUSES[category.key]) {
      statuses.set(canonicalLendingQbStatusKey(label), {
        value: lendingQbStatusToken(label),
        label,
        count: 0
      })
    }
    perCategory.set(category.key, statuses)
  }

  for (const row of rows) {
    const status = typeof row.loanStatus === 'string' ? row.loanStatus.trim() : ''
    if (!status) {
      if (mode.loanApplication && hasApplicationNumber(row)) loanApplicationCount += 1
      else withoutStatus += 1
      continue
    }
    const category = row.loanStatusCategory ?? ''
    const statuses = perCategory.get(category)
    if (!statuses) continue
    categoryCount.set(category, (categoryCount.get(category) ?? 0) + 1)
    const canonical = canonicalLendingQbStatusKey(status)
    let entry = statuses.get(canonical)
    if (!entry) {
      entry = {
        value: lendingQbStatusToken(status),
        label: lendingQbStatusDisplayLabel(status) || status,
        count: 0
      }
      statuses.set(canonical, entry)
    }
    entry.count += 1
  }

  return [
    { value: 'all', label: 'All loan statuses', count: rows.length },
    ...MARKETING_STATUS_CATEGORIES.map((category) => ({
      value: category.key,
      label: category.label,
      count: categoryCount.get(category.key) ?? 0,
      children: [...perCategory.get(category.key)!.values()]
    })),
    ...(mode.loanApplication
      ? [{ value: LOAN_STATUS_FILTER_LOAN_APPLICATION, label: 'Loan application', count: loanApplicationCount }]
      : []),
    { value: LOAN_STATUS_FILTER_NONE, label: 'No loan status', count: withoutStatus }
  ]
}

function hasApplicationNumber(row: LoanStatusFilterRow): boolean {
  return typeof row.applicationNumber === 'string' && row.applicationNumber.trim() !== ''
}

/** True when the contact belongs in the list for the chosen filter value. */
export function contactMatchesLoanStatusFilter(
  row: LoanStatusFilterRow,
  target: string,
  mode: LoanStatusFilterMode = {}
): boolean {
  if (!target || target === 'all') return true
  const status = typeof row.loanStatus === 'string' ? row.loanStatus.trim() : ''
  if (target === LOAN_STATUS_FILTER_LOAN_APPLICATION) return !status && hasApplicationNumber(row)
  if (target === LOAN_STATUS_FILTER_NONE) {
    return !status && !(mode.loanApplication && hasApplicationNumber(row))
  }
  const specific = lendingQbCanonicalFromToken(target)
  if (specific) return Boolean(status) && canonicalLendingQbStatusKey(status) === specific
  return row.loanStatusCategory === target
}

/** The plain list for tenants without Advanced Recipient Filtering: All, the five groups, No loan status. */
export function flatLoanStatusFilterOptions(mode: LoanStatusFilterMode = {}): { value: string; label: string }[] {
  return buildLoanStatusFilterOptions([], mode).map(({ value, label }) => ({ value, label }))
}

const CATEGORY_SORT_RANK = new Map<string, number>(
  MARKETING_STATUS_CATEGORIES.map((category, index) => [category.key, index])
)
const UNMAPPED_LOAN_STATUS_RANK = MARKETING_STATUS_CATEGORIES.length
const LOAN_APPLICATION_RANK = MARKETING_STATUS_CATEGORIES.length + 1
const NO_LOAN_STATUS_RANK = MARKETING_STATUS_CATEGORIES.length + 2

/**
 * Sort rank for a contact row on the Contacts page (Advanced Recipient Filtering tenants only):
 * New & Active Leads -> Active Borrowers -> Past Clients -> Inactive Leads -> On Hold ->
 * other loan statuses -> Loan application (second to last) -> No loan status (last).
 */
export function contactLoanStatusSortRank(row: LoanStatusFilterRow): number {
  const status = typeof row.loanStatus === 'string' ? row.loanStatus.trim() : ''
  if (status) {
    const categoryRank = row.loanStatusCategory ? CATEGORY_SORT_RANK.get(row.loanStatusCategory) : undefined
    return categoryRank !== undefined ? categoryRank : UNMAPPED_LOAN_STATUS_RANK
  }
  const appNum = typeof row.applicationNumber === 'string' ? row.applicationNumber.trim() : ''
  return appNum ? LOAN_APPLICATION_RANK : NO_LOAN_STATUS_RANK
}

/** Stable sort by loan status group; rows in the same group keep their existing order. */
export function sortContactsByLoanStatus<T extends LoanStatusFilterRow>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => contactLoanStatusSortRank(a) - contactLoanStatusSortRank(b))
}
