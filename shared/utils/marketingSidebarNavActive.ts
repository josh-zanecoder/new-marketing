/**
 * Pick the single sidebar item that should look active for the current path.
 * NuxtLink’s default “inclusive” active class lights up every prefix parent
 * (e.g. Email templates + Template categories) — and focus-visible outlines can
 * leave a second blue ring on a previously focused item. Only the longest
 * matching `to` wins.
 */
export function resolveMarketingSidebarActiveTo(
  path: string,
  itemTos: readonly string[]
): string | null {
  const current = String(path ?? '').split('?')[0]?.split('#')[0] || ''
  if (!current) return null
  const matches = itemTos.filter((to) => {
    const base = String(to ?? '').trim()
    if (!base) return false
    return current === base || current.startsWith(`${base}/`)
  })
  if (!matches.length) return null
  return matches.reduce((best, to) => (to.length > best.length ? to : best))
}

export function isMarketingSidebarNavActive(
  path: string,
  itemTo: string,
  itemTos: readonly string[]
): boolean {
  const active = resolveMarketingSidebarActiveTo(path, itemTos)
  return active != null && active === itemTo
}
