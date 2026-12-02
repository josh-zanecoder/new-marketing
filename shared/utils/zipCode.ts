/**
 * ZIP codes in the campaign filter are typed, not picked. A filter is only applied once the ZIP is
 * complete, so half a code ("750") never narrows the audience to nobody while it is being typed.
 */

/** A full 5-digit ZIP. */
export function isCompleteZip(raw: unknown): boolean {
  return /^\d{5}$/.test(String(raw ?? '').trim())
}

/** Digits only, at most 5: a ZIP code cannot be typed longer. */
export function sanitizeZipInput(raw: unknown): string {
  return String(raw ?? '')
    .replace(/\D/g, '')
    .slice(0, 5)
}

/** The value to apply for what is typed: the ZIP when complete, '' when cleared, null to wait. */
export function zipFilterValue(raw: unknown): string | null {
  const text = String(raw ?? '').trim()
  if (!text) return ''
  return isCompleteZip(text) ? text : null
}

/**
 * Pattern for a stored ZIP: a 5-digit filter also finds contacts stored as ZIP+4
 * ("75024-1234" or "750241234"); a ZIP+4 filter finds exactly that one.
 */
export function zipMatchPattern(value: string): string {
  const text = value.trim()
  if (/^\d{5}$/.test(text)) return `^${text}(?:-?\\d{4})?$`
  const plus4 = /^(\d{5})-?(\d{4})$/.exec(text)
  if (plus4) return `^${plus4[1]}-?${plus4[2]}$`
  return `^${text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`
}
