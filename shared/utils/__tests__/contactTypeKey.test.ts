import { describe, expect, it } from 'vitest'
import { contactTypeKeyFromLabel } from '../contactTypeKey'

const AUDIENCE_KEY_RE = /^[a-z0-9][a-z0-9_-]{0,63}$/

describe('contactTypeKeyFromLabel', () => {
  it('turns a typed name into a lowercase key', () => {
    expect(contactTypeKeyFromLabel('Realtor')).toBe('realtor')
    expect(contactTypeKeyFromLabel('  Past   Client ')).toBe('past_client')
    expect(contactTypeKeyFromLabel('Title & Escrow Co.')).toBe('title_escrow_co')
  })

  it('always produces a key the recipient lists accept', () => {
    for (const label of ['Realtor', 'Past Client', '123 Leads', 'A'.repeat(100), 'Café Owners']) {
      const key = contactTypeKeyFromLabel(label)
      expect(key).not.toBe('')
      expect(key).toMatch(AUDIENCE_KEY_RE)
    }
  })

  it('returns nothing for empty, symbol-only or non-text input', () => {
    expect(contactTypeKeyFromLabel('')).toBe('')
    expect(contactTypeKeyFromLabel('   ')).toBe('')
    expect(contactTypeKeyFromLabel('!!!')).toBe('')
    expect(contactTypeKeyFromLabel(undefined)).toBe('')
    expect(contactTypeKeyFromLabel(42)).toBe('')
  })

  it('never uses the reserved "All types" key', () => {
    expect(contactTypeKeyFromLabel('All types')).toBe('')
    expect(contactTypeKeyFromLabel('all_types')).toBe('')
  })
})
