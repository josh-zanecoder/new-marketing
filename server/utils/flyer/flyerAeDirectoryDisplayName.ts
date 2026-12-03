/**
 * Display name from an email when the CRM owner name (`metadata.ownerFirstName` /
 * `ownerLastName`) was never synced: `hans.archer@…` → `Hans Archer`.
 * Pure digits / symbols are not name-like, so those yield `''` (caller falls back to the email).
 */
export function flyerAeDisplayNameFromEmail(email: string): string {
  const local = (email.split('@')[0] ?? '').split('+')[0] ?? ''
  const words = local
    .split(/[^a-zA-Z]+/)
    .map((word) => word.trim())
    .filter((word) => word && /\D/.test(word))
  if (!words.length) return ''
  return words.map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()).join(' ')
}
