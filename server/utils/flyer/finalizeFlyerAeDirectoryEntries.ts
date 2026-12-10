import type { FlyerAeDirectoryEntry } from '~~/shared/types/flyerAePrint'
import { flyerAeDisplayNameFromEmail } from './flyerAeDirectoryDisplayName'

/** Name worth keeping: a real name, not blank and not just the email repeated. */
function usableName(entry: FlyerAeDirectoryEntry): string {
  const name = entry.name.trim()
  return name && name.toLowerCase() !== entry.email ? name : ''
}

function finalizeEntry(entry: FlyerAeDirectoryEntry): FlyerAeDirectoryEntry {
  const email = entry.email.trim().toLowerCase()
  return {
    email,
    name: usableName({ ...entry, email }) || flyerAeDisplayNameFromEmail(email) || email,
    phone: entry.phone.trim(),
    nmls: entry.nmls.trim()
  }
}

/**
 * Picker list from the CRM handoff entries only: dedupe by email (first wins), drop the
 * signed-in user ("Whoever prints it" covers them), sort by name. No contact fallback.
 */
export function finalizeFlyerAeDirectoryEntries(
  entries: ReadonlyArray<FlyerAeDirectoryEntry>,
  selfEmail: string
): FlyerAeDirectoryEntry[] {
  const self = selfEmail.trim().toLowerCase()
  const byEmail = new Map<string, FlyerAeDirectoryEntry>()
  for (const entry of entries) {
    const email = entry.email.trim().toLowerCase()
    if (!email.includes('@') || email === self || byEmail.has(email)) continue
    byEmail.set(email, finalizeEntry(entry))
  }
  return [...byEmail.values()].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  )
}

/** One AE from the handoff list by email, or null (save time answers 404). */
export function findHandoffFlyerAeDirectoryEntry(
  entries: ReadonlyArray<FlyerAeDirectoryEntry>,
  email: string
): FlyerAeDirectoryEntry | null {
  const normalized = email.trim().toLowerCase()
  if (!normalized) return null
  const found = entries.find((entry) => entry.email.trim().toLowerCase() === normalized)
  return found ? finalizeEntry(found) : null
}
