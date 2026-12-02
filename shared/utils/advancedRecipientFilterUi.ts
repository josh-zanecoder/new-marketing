/**
 * Small pure rules behind the Advanced Recipient Filtering form. They live here (not in the
 * component) so they can be unit tested.
 */

type FilterRowLike = { recipientFilterId: string; listPropertyValue: string }
type FilterGroupLike = { rows: FilterRowLike[]; joins: string[] }

/**
 * True when the filtered audience may be saved / scheduled / sent. The count must be for the CURRENT
 * filters: while a new count is on its way the previous number is stale, so it never counts.
 */
export function isFilterAudienceSendable(state: {
  ready: boolean
  total: number
  counting?: boolean
}): boolean {
  return state.ready && state.counting !== true && state.total > 0
}

/**
 * Standard fields (state, city, ZIP, ...) are loaded per contact type and added next to the
 * admin-registered filters. Always rebuilt from the registered filters plus the builtins of the
 * CURRENT contact type, so going type A -> B -> A shows A's options again (never B's leftovers).
 */
export function withBuiltinFiltersForAudience<T extends { id: string; contactType?: string; property?: string; propertyType?: string }>(
  recipientFilters: readonly T[],
  builtins: readonly T[],
  audience: string,
  isBuiltinId: (id: string) => boolean
): T[] {
  const aud = audience.trim().toLowerCase()
  const registry = recipientFilters.filter((f) => !isBuiltinId(f.id))
  // A field the tenant already registered for this contact type is not offered twice.
  const taken = new Set(
    registry
      .filter((f) => (f.contactType ?? '').trim().toLowerCase() === aud)
      .map((f) => `${f.property}:${f.propertyType}`)
  )
  return [...registry, ...builtins.filter((f) => !taken.has(`${f.property}:${f.propertyType}`))]
}

/**
 * Adds a dedicated address filter (state, city, ZIP, street, county) to the form's groups.
 * It goes into a group that holds only address filters (created when there is none), never into a
 * group of "More filters" conditions or the picked-emails group. Putting it there left a join the
 * user could neither see nor fix, and blocked Save.
 */
export function addDedicatedFilterRow(
  groups: FilterGroupLike[],
  groupJoins: string[],
  row: FilterRowLike,
  opts: { isDedicated: (id: string) => boolean; emailId: string }
): void {
  const isAddressGroup = (g: FilterGroupLike) =>
    g.rows.every((r) => !r.recipientFilterId || (opts.isDedicated(r.recipientFilterId) && r.recipientFilterId !== opts.emailId))
  let target = groups.find(isAddressGroup)
  if (!target) {
    groups.push({ rows: [], joins: [] })
    target = groups[groups.length - 1]!
    const slot = groups.length - 2
    if (slot >= 0 && groupJoins[slot] !== 'and' && groupJoins[slot] !== 'or') groupJoins[slot] = 'and'
  }
  target.rows.push(row)
}

/** What the Status dropdown shows: "All Status" until something is picked. */
export function statusTriggerLabel(selectedLabels: readonly string[]): string {
  if (selectedLabels.length === 0) return 'All Status'
  if (selectedLabels.length === 1) return selectedLabels[0]!
  return `${selectedLabels[0]} +${selectedLabels.length - 1} more`
}

/**
 * Picking an email in the dropdown adds it; picking one that is already chosen takes it off
 * again. The chosen emails are listed in the recipients card, so there is no separate chip box.
 */
export function toggleEmailSelection(current: readonly string[], email: string): string[] {
  const value = email.trim()
  if (!value) return [...current]
  const key = value.toLowerCase()
  return current.some((e) => e.toLowerCase() === key)
    ? current.filter((e) => e.toLowerCase() !== key)
    : [...current, value]
}

/**
 * Where a dropdown menu goes when it is drawn on top of the page (not inside the form card, which
 * would cut it off). Opens below the field, or above it when there is no room below.
 */
export function floatingMenuStyle(
  anchor: { top: number; bottom: number; left: number; width: number },
  viewport: { width: number; height: number },
  opts: { maxHeight?: number; gap?: number; pad?: number } = {}
): Record<string, string> {
  const maxHeight = opts.maxHeight ?? 240
  const gap = opts.gap ?? 4
  const pad = opts.pad ?? 8
  const spaceBelow = viewport.height - anchor.bottom - pad
  const spaceAbove = anchor.top - pad
  const openUp = spaceBelow < Math.min(maxHeight, 160) && spaceAbove > spaceBelow
  const available = (openUp ? spaceAbove : spaceBelow) - gap
  const width = Math.min(anchor.width, viewport.width - pad * 2)
  const left = Math.max(pad, Math.min(anchor.left, viewport.width - width - pad))
  const base = {
    left: `${left}px`,
    width: `${width}px`,
    maxHeight: `${Math.max(Math.min(maxHeight, available), 120)}px`
  }
  return openUp
    ? { ...base, bottom: `${viewport.height - anchor.top + gap}px` }
    : { ...base, top: `${anchor.bottom + gap}px` }
}

/**
 * Placeholder of an address dropdown. With no values yet it says why the list is empty, instead of
 * the field disappearing from the form.
 */
export function addressDropdownPlaceholder(placeholder: string, label: string, hasValues: boolean): string {
  return hasValues ? placeholder : `No ${label.toLowerCase()} on your contacts yet`
}
