/**
 * Editable brand list rows for admin (fonts / colors).
 * Keeps at least one input visible; compact empties before save/parse.
 */

export function padAiFlyerBrandListForEdit(items: readonly string[]): string[] {
  const next = items.map((s) => String(s ?? ''))
  return next.length > 0 ? next : ['']
}

export function compactAiFlyerBrandListItems(items: readonly string[]): string[] {
  return items.map((s) => String(s ?? '').trim()).filter(Boolean)
}

export function canAddAiFlyerBrandListItem(
  items: readonly string[],
  maxItems: number
): boolean {
  return items.length < maxItems
}

export function addAiFlyerBrandListItem(
  items: readonly string[],
  maxItems: number
): string[] {
  if (!canAddAiFlyerBrandListItem(items, maxItems)) {
    return padAiFlyerBrandListForEdit(items)
  }
  return [...items.map((s) => String(s ?? '')), '']
}

export function removeAiFlyerBrandListItem(
  items: readonly string[],
  index: number
): string[] {
  if (items.length <= 1) return ['']
  if (index < 0 || index >= items.length) {
    return padAiFlyerBrandListForEdit(items)
  }
  return items.filter((_, i) => i !== index).map((s) => String(s ?? ''))
}

export function updateAiFlyerBrandListItem(
  items: readonly string[],
  index: number,
  value: string
): string[] {
  const next = items.map((s) => String(s ?? ''))
  if (index < 0 || index >= next.length) return padAiFlyerBrandListForEdit(next)
  next[index] = value
  return next
}
