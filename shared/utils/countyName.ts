/**
 * County names are typed in the campaign filter. "Collin" and "Collin County" are the same county,
 * so either spelling finds contacts stored either way.
 */

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** The county name without a trailing "County" / "Parish" word ("Collin County" -> "Collin"). */
export function countyBaseName(raw: unknown): string {
  return String(raw ?? '')
    .trim()
    .replace(/\s+(county|parish)$/i, '')
    .trim()
}

/** Whole-value, case-insensitive pattern for a typed county. */
export function countyMatchPattern(value: string): string {
  const base = countyBaseName(value)
  return `^${escapeRegex(base)}(?:\\s+(?:county|parish))?$`
}
