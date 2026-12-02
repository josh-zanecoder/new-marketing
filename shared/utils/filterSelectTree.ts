/** Dropdown options that may nest a second level (e.g. a loan status group and its statuses). */
export interface TreeOption {
  value: string
  label: string
  count?: number
  children?: readonly TreeOption[]
}

export interface TreeRow<T extends TreeOption = TreeOption> {
  option: T
  depth: 0 | 1
  hasChildren: boolean
  expanded: boolean
}

function matches(option: TreeOption, q: string): boolean {
  return (
    String(option.label ?? '').toLowerCase().includes(q) ||
    String(option.value ?? '').toLowerCase().includes(q)
  )
}

/** Every option on both levels, top level first within each group. */
export function flattenTreeOptions<T extends TreeOption>(options: readonly T[]): T[] {
  const out: T[] = []
  for (const option of options) {
    out.push(option)
    for (const child of option.children ?? []) out.push(child as T)
  }
  return out
}

/** The group a nested option sits in, or null for a top-level option. */
export function parentValueOf(options: readonly TreeOption[], value: string): string | null {
  for (const option of options) {
    if (option.children?.some((c) => c.value === value)) return option.value
  }
  return null
}

/**
 * Rows to render. A group's statuses show only while it is expanded; while searching, every group
 * with a matching status is shown opened so the match is visible.
 */
export function visibleTreeRows<T extends TreeOption>(
  options: readonly T[],
  query: string,
  expanded: ReadonlySet<string>
): TreeRow<T>[] {
  const q = query.trim().toLowerCase()
  const rows: TreeRow<T>[] = []
  for (const option of options) {
    const children = (option.children ?? []) as readonly T[]
    const hasChildren = children.length > 0
    if (!q) {
      const open = hasChildren && expanded.has(option.value)
      rows.push({ option, depth: 0, hasChildren, expanded: open })
      if (open) for (const child of children) rows.push({ option: child, depth: 1, hasChildren: false, expanded: false })
      continue
    }
    const matchedChildren = children.filter((c) => matches(c, q))
    if (!matches(option, q) && !matchedChildren.length) continue
    rows.push({ option, depth: 0, hasChildren, expanded: matchedChildren.length > 0 })
    for (const child of matchedChildren) rows.push({ option: child, depth: 1, hasChildren: false, expanded: false })
  }
  return rows
}

/** Trigger text: a nested pick reads "Group · Status"; an unknown value falls back to the first option. */
export function selectedTreeLabel(options: readonly TreeOption[], value: string): string {
  for (const option of options) {
    if (option.value === value) return option.label
    const child = option.children?.find((c) => c.value === value)
    if (child) return `${option.label} · ${child.label}`
  }
  return options[0]?.label ?? 'Select…'
}
