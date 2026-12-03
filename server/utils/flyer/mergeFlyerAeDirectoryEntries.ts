import type { FlyerAeDirectoryEntry } from '~~/shared/types/flyerAePrint'
import { flyerAeDisplayNameFromEmail } from './flyerAeDirectoryDisplayName'

/** Name worth keeping: a real name, not blank and not just the email repeated. */
function usableName(entry: FlyerAeDirectoryEntry | undefined): string {
  const name = entry?.name.trim() ?? ''
  return name && name.toLowerCase() !== entry?.email.toLowerCase() ? name : ''
}

function mergeOne(
  email: string,
  handoff: FlyerAeDirectoryEntry | undefined,
  scanned: FlyerAeDirectoryEntry | undefined
): FlyerAeDirectoryEntry {
  return {
    email,
    name: usableName(handoff) || usableName(scanned) || flyerAeDisplayNameFromEmail(email) || email,
    phone: handoff?.phone.trim() || scanned?.phone.trim() || ''
  }
}

/**
 * Directory = AEs from the CRM handoff (`aes` claim: real name / phone of CRM users in the
 * launcher's scope) plus AEs found as contact owners. The handoff wins per field; the
 * contact scan fills gaps and adds owners the handoff did not list. Sorted by name,
 * without the signed-in user ("Whoever prints it" covers them).
 */
export function mergeFlyerAeDirectoryEntries(
  handoff: ReadonlyArray<FlyerAeDirectoryEntry>,
  scanned: ReadonlyArray<FlyerAeDirectoryEntry>,
  selfEmail: string
): FlyerAeDirectoryEntry[] {
  const self = selfEmail.trim().toLowerCase()
  const handoffByEmail = new Map(handoff.map((entry) => [entry.email.toLowerCase(), entry]))
  const scannedByEmail = new Map(scanned.map((entry) => [entry.email.toLowerCase(), entry]))
  const emails = new Set([...handoffByEmail.keys(), ...scannedByEmail.keys()])

  return [...emails]
    .filter((email) => email && email !== self)
    .map((email) => mergeOne(email, handoffByEmail.get(email), scannedByEmail.get(email)))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}

/** One AE from either source (handoff wins per field), or null when neither knows the email. */
export function mergeFlyerAeDirectoryEntry(
  email: string,
  handoff: FlyerAeDirectoryEntry | undefined,
  scanned: FlyerAeDirectoryEntry | null
): FlyerAeDirectoryEntry | null {
  const normalized = email.trim().toLowerCase()
  if (!normalized || (!handoff && !scanned)) return null
  return mergeOne(normalized, handoff, scanned ?? undefined)
}
