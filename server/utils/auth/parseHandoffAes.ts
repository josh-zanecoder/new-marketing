import {
  HANDOFF_AE_NAME_MAX_LENGTH,
  HANDOFF_AE_NMLS_MAX_LENGTH,
  HANDOFF_AE_PHONE_MAX_LENGTH,
  MAX_HANDOFF_AES_IN_SESSION
} from '@server/constants/handoffAes.constants'
import type { FlyerAeDirectoryEntry } from '~~/shared/types/flyerAePrint'

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : ''
}

/**
 * CRM `aes` claim (`[email, name, phone, nmls?]` tuples; `nmls` from Retail) → AEs the launcher may print flyers for.
 * Both the handoff JWT and the browser session cookie use this shape. Invalid / duplicate
 * emails are dropped; `name` may be empty (the directory derives one from the email).
 */
export function parseHandoffAes(raw: unknown): FlyerAeDirectoryEntry[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  const entries: FlyerAeDirectoryEntry[] = []
  for (const tuple of raw) {
    if (!Array.isArray(tuple)) continue
    const email = text(tuple[0], 255).toLowerCase()
    if (!email.includes('@') || seen.has(email)) continue
    seen.add(email)
    entries.push({
      email,
      name: text(tuple[1], HANDOFF_AE_NAME_MAX_LENGTH),
      phone: text(tuple[2], HANDOFF_AE_PHONE_MAX_LENGTH),
      nmls: text(tuple[3], HANDOFF_AE_NMLS_MAX_LENGTH)
    })
    if (entries.length >= MAX_HANDOFF_AES_IN_SESSION) break
  }
  return entries
}

/** Entries → the compact tuple form stored in the session cookie (NMLS only when present). */
export function serializeHandoffAes(entries: ReadonlyArray<FlyerAeDirectoryEntry>): string[][] {
  return entries
    .slice(0, MAX_HANDOFF_AES_IN_SESSION)
    .map((entry) =>
      entry.nmls ? [entry.email, entry.name, entry.phone, entry.nmls] : [entry.email, entry.name, entry.phone]
    )
}
