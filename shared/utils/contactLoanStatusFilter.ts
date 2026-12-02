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
}

/**
 * Loan status filter: "All", each marketing group (with its specific statuses nested under it),
 * then "No loan status". Every standard status is listed even when nobody has it yet; other
 * statuses seen on contacts are added under the group they belong to.
 */
export function buildLoanStatusFilterOptions(
  rows: readonly LoanStatusFilterRow[]
): LoanStatusFilterOption[] {
  const perCategory = new Map<string, Map<string, LoanStatusFilterOption>>()
  const categoryCount = new Map<string, number>()
  let withoutStatus = 0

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
      withoutStatus += 1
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
    { value: LOAN_STATUS_FILTER_NONE, label: 'No loan status', count: withoutStatus }
  ]
}

/** True when the contact belongs in the list for the chosen filter value. */
export function contactMatchesLoanStatusFilter(row: LoanStatusFilterRow, target: string): boolean {
  if (!target || target === 'all') return true
  const status = typeof row.loanStatus === 'string' ? row.loanStatus.trim() : ''
  if (target === LOAN_STATUS_FILTER_NONE) return !status
  const specific = lendingQbCanonicalFromToken(target)
  if (specific) return Boolean(status) && canonicalLendingQbStatusKey(status) === specific
  return row.loanStatusCategory === target
}

/** The plain list for tenants without Advanced Recipient Filtering: All, the five groups, No loan status. */
export function flatLoanStatusFilterOptions(): { value: string; label: string }[] {
  return buildLoanStatusFilterOptions([]).map(({ value, label }) => ({ value, label }))
}
