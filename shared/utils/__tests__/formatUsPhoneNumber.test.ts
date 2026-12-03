import { describe, expect, it } from 'vitest'
import { formatUsPhoneNumber } from '../formatUsPhoneNumber'

describe('formatUsPhoneNumber', () => {
  it('formats a full US number', () => {
    expect(formatUsPhoneNumber('1231231234')).toBe('(123) 123-1234')
    expect(formatUsPhoneNumber('123-123-1234')).toBe('(123) 123-1234')
    expect(formatUsPhoneNumber('(123) 123-1234')).toBe('(123) 123-1234')
  })

  it('formats progressively while typing', () => {
    expect(formatUsPhoneNumber('')).toBe('')
    expect(formatUsPhoneNumber('123')).toBe('123')
    expect(formatUsPhoneNumber('1234')).toBe('(123) 4')
    expect(formatUsPhoneNumber('123456')).toBe('(123) 456')
    expect(formatUsPhoneNumber('123123123')).toBe('(123) 123-123')
  })

  it('drops a leading US country code', () => {
    expect(formatUsPhoneNumber('11231231234')).toBe('(123) 123-1234')
    expect(formatUsPhoneNumber('1 (123) 123-1234')).toBe('(123) 123-1234')
  })

  it('never goes past 10 digits', () => {
    expect(formatUsPhoneNumber('21312312345678')).toBe('(213) 123-1234')
    expect(formatUsPhoneNumber('(213) 123-1234 5678')).toBe('(213) 123-1234')
    expect(formatUsPhoneNumber('+1 (213) 123-1234')).toBe('(213) 123-1234')
  })

  it('returns empty for no digits', () => {
    expect(formatUsPhoneNumber('abc')).toBe('')
    expect(formatUsPhoneNumber('  ')).toBe('')
  })
})
