/** User-facing message from a `$fetch` / Error, falling back to the given copy. */
export function resolveFlyerErrorMessage(e: unknown, fallback: string): string {
  if (e && typeof e === 'object' && 'data' in e) {
    const message = (e as { data?: { message?: string } }).data?.message
    if (message) return String(message)
  }
  if (e instanceof Error && e.message) return e.message
  return fallback
}
