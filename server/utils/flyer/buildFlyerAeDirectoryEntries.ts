import { formatPersonDisplayName } from '~~/shared/formatPersonDisplayName'
import type { FlyerAeDirectoryEntry } from '~~/shared/types/flyerAePrint'
import { flyerAeDisplayNameFromEmail } from './flyerAeDirectoryDisplayName'

export type FlyerAeDirectoryRow = {
  _id: unknown
  firstName?: unknown
  lastName?: unknown
  phone?: unknown
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Aggregation row → directory entry (name from owner first/last, then from the email). */
export function toFlyerAeDirectoryEntry(row: FlyerAeDirectoryRow): FlyerAeDirectoryEntry | null {
  const email = text(row._id).toLowerCase()
  if (!email) return null
  const name =
    formatPersonDisplayName({ firstName: text(row.firstName), lastName: text(row.lastName) }) ||
    flyerAeDisplayNameFromEmail(email)
  return { email, name: name || email, phone: text(row.phone) }
}

/** Entries sorted by name, without the signed-in user (they use "My info" instead). */
export function buildFlyerAeDirectoryEntries(
  rows: ReadonlyArray<FlyerAeDirectoryRow>,
  selfEmail: string
): FlyerAeDirectoryEntry[] {
  const self = selfEmail.trim().toLowerCase()
  return rows
    .map(toFlyerAeDirectoryEntry)
    .filter((entry): entry is FlyerAeDirectoryEntry => entry !== null && entry.email !== self)
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}
