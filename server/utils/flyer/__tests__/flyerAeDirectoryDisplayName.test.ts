import { describe, expect, it } from 'vitest'
import { flyerAeDisplayNameFromEmail } from '../flyerAeDirectoryDisplayName'

describe('flyerAeDisplayNameFromEmail', () => {
  it('title-cases dotted / underscored local parts', () => {
    expect(flyerAeDisplayNameFromEmail('hans.archer@mortdash.com')).toBe('Hans Archer')
    expect(flyerAeDisplayNameFromEmail('hans_archer@mortdash.com')).toBe('Hans Archer')
    expect(flyerAeDisplayNameFromEmail('HANS@mortdash.com')).toBe('Hans')
  })

  it('handles plus addressing and keeps non-numeric words', () => {
    expect(flyerAeDisplayNameFromEmail('hans+flyer@mortdash.com')).toBe('Hans')
    expect(flyerAeDisplayNameFromEmail('hans123@mortdash.com')).toBe('Hans')
  })

  it('returns empty when there is nothing name-like', () => {
    expect(flyerAeDisplayNameFromEmail('12345@mortdash.com')).toBe('')
    expect(flyerAeDisplayNameFromEmail('')).toBe('')
    expect(flyerAeDisplayNameFromEmail('@mortdash.com')).toBe('')
  })
})
