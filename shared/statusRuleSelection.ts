/**
 * Picking statuses in a Status Automation rule: a group checkbox (`category:<key>`) and the
 * specific statuses (`status:<name>`) inside it. These pure helpers return the new list of picked
 * tokens, so the form and the tests share one set of rules.
 */

/** Ticking or unticking a whole group. Ticking folds the group's separately picked statuses into it. */
export function toggleGroupSelection(
  selected: readonly string[],
  groupToken: string,
  groupStatusTokens: readonly string[]
): string[] {
  if (selected.includes(groupToken)) return selected.filter((v) => v !== groupToken)
  const inGroup = new Set(groupStatusTokens)
  return [...selected.filter((v) => !inGroup.has(v)), groupToken]
}

/**
 * Ticking or unticking one specific status.
 * - Unticking one while its group is ticked turns the group into an explicit list of the others.
 * - Ticking every status of a group folds them back into the group.
 */
export function toggleStatusSelection(
  selected: readonly string[],
  statusToken: string,
  groupToken: string | null,
  groupStatusTokens: readonly string[]
): string[] {
  const inGroup = new Set(groupStatusTokens)
  if (groupToken && selected.includes(groupToken)) {
    return [
      ...selected.filter((v) => v !== groupToken && !inGroup.has(v)),
      ...groupStatusTokens.filter((v) => v !== statusToken)
    ]
  }
  const next = selected.includes(statusToken)
    ? selected.filter((v) => v !== statusToken)
    : [...selected, statusToken]
  if (groupToken && groupStatusTokens.length && groupStatusTokens.every((v) => next.includes(v))) {
    return [...next.filter((v) => !inGroup.has(v)), groupToken]
  }
  return next
}

/** A status counts as picked on its own or through its ticked group. */
export function isStatusSelected(
  selected: readonly string[],
  statusToken: string,
  groupToken: string | null
): boolean {
  return selected.includes(statusToken) || (!!groupToken && selected.includes(groupToken))
}

/** Some, but not all, of a group is picked (the group box shows a dash). */
export function isGroupPartiallySelected(
  selected: readonly string[],
  groupToken: string,
  groupStatusTokens: readonly string[]
): boolean {
  return !selected.includes(groupToken) && groupStatusTokens.some((v) => selected.includes(v))
}
