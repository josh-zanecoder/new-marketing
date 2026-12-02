import { MANUAL_RECIPIENT_SOURCE_STATUS_RULE } from '@server/models/tenant/ManualRecipients'

export type ExistingRecipientRow = {
  contact: string
  source?: string | null
  createdAt?: Date | string | null
}

export type ManualRecipientSyncPlan = {
  /** Contacts the owner picked that are not listed yet: insert them. */
  toAdd: string[]
  /** Listed contacts the owner took out: delete them. */
  toRemove: string[]
  /** Removed contacts Status Automation must not add back to this campaign. */
  optOut: string[]
  /** Contacts the owner put back by hand: forget any earlier opt-out. */
  clearOptOut: string[]
  /** Added by a status rule after the edit page loaded: the page never saw them, so keep them. */
  keptUnseen: string[]
}

function time(value: Date | string | null | undefined): number {
  if (!value) return NaN
  return new Date(value).getTime()
}

/**
 * Works out how a campaign save changes the recipient list, without wiping the list first.
 *
 * Deleting everything and re-inserting the page's copy would (a) drop people a status rule added
 * after the page loaded and (b) leave a gap in which a concurrent rule run sees an empty list.
 * Instead only real differences are applied, and a person the owner took out is remembered so an
 * Auto Enroll rule does not bring them straight back.
 */
export function planManualRecipientSync(input: {
  existing: readonly ExistingRecipientRow[]
  desired: readonly string[]
  /** Server time at which the edit page read the recipient list (omit when unknown). */
  loadedAt?: Date | string | null
  /** True when a status rule feeds this campaign, so owner removals must be remembered. */
  trackOptOuts: boolean
}): ManualRecipientSyncPlan {
  const desired = new Set(input.desired.map(String))
  const listed = new Set(input.existing.map((r) => String(r.contact)))
  const loadedAt = time(input.loadedAt)

  const toAdd = [...desired].filter((id) => !listed.has(id))
  const toRemove: string[] = []
  const keptUnseen: string[] = []

  for (const row of input.existing) {
    const id = String(row.contact)
    if (desired.has(id)) continue
    const addedByRule = row.source === MANUAL_RECIPIENT_SOURCE_STATUS_RULE
    const addedAfterLoad = Number.isFinite(loadedAt) && time(row.createdAt) > loadedAt
    if (addedByRule && addedAfterLoad) keptUnseen.push(id)
    else toRemove.push(id)
  }

  return {
    toAdd,
    toRemove,
    optOut: input.trackOptOuts ? [...toRemove] : [],
    clearOptOut: [...toAdd],
    keptUnseen
  }
}
