/**
 * Contacts page: State and ZIP dropdowns. A contact can have an address (CRM) and a loan property
 * address (its loan file); both count, because the Contacts list shows both.
 */

import { usStateCode } from './usStates'

export type ContactAddressFilterKey = 'state' | 'zip'

export type ContactAddressFilterRow = {
  address?: Partial<Record<ContactAddressFilterKey, string | null>> | null
  loanPropertyAddress?: Partial<Record<ContactAddressFilterKey, string | null>> | null
}

/** Every non-empty value of this field on a contact (its address and its loan property address). */
export function contactAddressValues(row: ContactAddressFilterRow, key: ContactAddressFilterKey): string[] {
  const out: string[] = []
  for (const source of [row.address, row.loanPropertyAddress]) {
    const raw = String(source?.[key] ?? '').trim()
    // "Texas" and "tx" are the state "TX", so one contact never splits the dropdown or misses a match.
    const value = key === 'state' ? (usStateCode(raw) ?? raw) : raw
    if (value) out.push(value)
  }
  return out
}

/**
 * Distinct values for the dropdown, sorted. Case does not split a value ("tx" and "TX" are one
 * choice); the first spelling seen is the one shown.
 */
export function contactAddressFilterOptions(
  rows: readonly ContactAddressFilterRow[],
  key: ContactAddressFilterKey
): string[] {
  const byKey = new Map<string, string>()
  for (const row of rows) {
    for (const value of contactAddressValues(row, key)) {
      const norm = value.toLowerCase()
      if (!byKey.has(norm)) byKey.set(norm, value)
    }
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b))
}

export type ContactAddressTextKey = 'city' | 'street'

export type ContactAddressTextRow = {
  address?: Partial<Record<ContactAddressTextKey, string | null>> | null
  loanPropertyAddress?: Partial<Record<ContactAddressTextKey, string | null>> | null
}

/**
 * City and Address are typed, not picked: a street is unique per contact, so a dropdown would list
 * almost every contact. True when the text appears (any case) in the contact address or the loan
 * property address. Empty text lets every row through.
 */
export function contactAddressTextMatches(
  row: ContactAddressTextRow,
  key: ContactAddressTextKey,
  query: string
): boolean {
  const needle = query.trim().toLowerCase()
  if (!needle) return true
  return [row.address, row.loanPropertyAddress].some((source) =>
    String(source?.[key] ?? '').trim().toLowerCase().includes(needle)
  )
}

/** True when the row passes the dropdown. `'all'` (or empty) lets every row through. */
export function contactMatchesAddressFilter(
  row: ContactAddressFilterRow,
  key: ContactAddressFilterKey,
  selected: string
): boolean {
  if (!selected || selected === 'all') return true
  const picked = selected.trim()
  const wanted = (key === 'state' ? (usStateCode(picked) ?? picked) : picked).toLowerCase()
  return contactAddressValues(row, key).some((value) => value.toLowerCase() === wanted)
}
