import type { AiFlyerBrandFontGroup } from '../constants/aiFlyerBrandFontSuggestions'

/**
 * Filter grouped fonts by a search query (prefix matches first, then contains),
 * hide excluded names, and cap the total so the dropdown stays fast.
 */
export function filterAiFlyerBrandFontGroups(
  groups: readonly AiFlyerBrandFontGroup[],
  query: string,
  options: { exclude?: readonly string[]; limit: number }
): AiFlyerBrandFontGroup[] {
  const needle = query.trim().toLowerCase()
  const excluded = new Set((options.exclude ?? []).map((name) => name.trim().toLowerCase()))
  const seen = new Set<string>()
  let remaining = options.limit
  const result: AiFlyerBrandFontGroup[] = []

  for (const group of groups) {
    if (remaining <= 0) break
    const prefix: string[] = []
    const contains: string[] = []
    for (const font of group.fonts) {
      const key = font.toLowerCase()
      if (excluded.has(key) || seen.has(key)) continue
      if (!needle || key.startsWith(needle)) prefix.push(font)
      else if (key.includes(needle)) contains.push(font)
    }
    const fonts = [...prefix, ...contains].slice(0, remaining)
    if (!fonts.length) continue
    for (const font of fonts) seen.add(font.toLowerCase())
    remaining -= fonts.length
    result.push({ label: group.label, fonts })
  }
  return result
}
