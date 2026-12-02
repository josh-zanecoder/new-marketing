/**
 * Contacts page filter bar: how many dropdown filters are narrowing the list right now.
 * `'all'` (or empty) means a dropdown is not limiting anything.
 */
export function activeContactFilterCount(values: readonly (string | null | undefined)[]): number {
  return values.filter((value) => {
    const v = String(value ?? '').trim()
    return v !== '' && v !== 'all'
  }).length
}
