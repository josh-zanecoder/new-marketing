import { describe, expect, it } from 'vitest'
import { isCompleteZip, sanitizeZipInput, zipFilterValue, zipMatchPattern } from '../zipCode'

describe('isCompleteZip', () => {
  it.each(['75024', '03244', ' 75024 '])('%s is complete', (zip) => {
    expect(isCompleteZip(zip)).toBe(true)
  })
  it.each(['', '750', '7502', '750245', '123333333', '75024-1234', 'abcde', null, undefined])(
    '%s is not complete',
    (zip) => {
      expect(isCompleteZip(zip)).toBe(false)
    }
  )
})

describe('sanitizeZipInput', () => {
  it('keeps digits only, at most 5', () => {
    expect(sanitizeZipInput('75a0 24')).toBe('75024')
    expect(sanitizeZipInput('123333333')).toBe('12333')
    expect(sanitizeZipInput('75024-1234')).toBe('75024')
    expect(sanitizeZipInput('03244')).toBe('03244')
    expect(sanitizeZipInput(null)).toBe('')
  })
})

describe('zipFilterValue', () => {
  it('applies a complete ZIP, clears on empty, and waits while it is half typed', () => {
    expect(zipFilterValue('75024')).toBe('75024')
    expect(zipFilterValue(' 75024 ')).toBe('75024')
    expect(zipFilterValue('')).toBe('')
    expect(zipFilterValue('   ')).toBe('')
    expect(zipFilterValue('750')).toBeNull()
  })
})

describe('zipMatchPattern', () => {
  const matches = (value: string, stored: string) => new RegExp(zipMatchPattern(value), 'i').test(stored)

  it('a 5-digit ZIP finds that ZIP and its ZIP+4 forms, keeping leading zeros', () => {
    expect(matches('75024', '75024')).toBe(true)
    expect(matches('75024', '75024-1234')).toBe(true)
    expect(matches('75024', '750241234')).toBe(true)
    expect(matches('03244', '03244')).toBe(true)
  })

  it('never matches another ZIP, a longer number or a substring', () => {
    expect(matches('75024', '75025')).toBe(false)
    expect(matches('75024', '750240')).toBe(false)
    expect(matches('75024', '175024')).toBe(false)
    expect(matches('75024', '3244')).toBe(false)
  })

  it('a ZIP+4 finds exactly that one', () => {
    expect(matches('75024-1234', '75024-1234')).toBe(true)
    expect(matches('75024-1234', '750241234')).toBe(true)
    expect(matches('75024-1234', '75024-9999')).toBe(false)
    expect(matches('75024-1234', '75024')).toBe(false)
  })

  it('treats anything else literally (no regex injection)', () => {
    expect(matches('7.*', '75024')).toBe(false)
  })
})
