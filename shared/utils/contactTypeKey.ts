import { AUDIENCE_ALL_TYPES } from '../recipientAudience'

export const CONTACT_TYPE_LABEL_MAX_LENGTH = 60

/**
 * Stable contact type key from a name the tenant typed ("Past Client" → "past_client").
 * Matches the recipient-list audience key rules: lowercase letters, numbers, `_` and `-`,
 * starting with a letter or number, at most 64 characters. Returns "" when nothing usable is left,
 * and for the reserved "All types" key.
 */
export function contactTypeKeyFromLabel(label: unknown): string {
  if (typeof label !== 'string') return ''
  const key = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64)
    .replace(/_+$/g, '')
  if (!key || key === AUDIENCE_ALL_TYPES) return ''
  return key
}
