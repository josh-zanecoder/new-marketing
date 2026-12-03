/**
 * Advanced Recipient Filtering: the "All types" audience.
 * A regular audience is one contact type key (borrower, loan officer, ...) and limits the list to
 * contacts of that type. `all_types` means no contact type limit, so every marketable contact is
 * a candidate before the other filters apply. Only the Advanced Recipient Filtering routes accept it.
 */
export const AUDIENCE_ALL_TYPES = 'all_types'

export const AUDIENCE_ALL_TYPES_LABEL = 'All types'

export function isAllTypesAudience(audience: unknown): boolean {
  return typeof audience === 'string' && audience.trim().toLowerCase() === AUDIENCE_ALL_TYPES
}
