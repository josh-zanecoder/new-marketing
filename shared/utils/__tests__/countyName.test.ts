import { describe, expect, it } from 'vitest'
import { countyBaseName, countyMatchPattern } from '../countyName'

const matches = (typed: string, stored: string) => new RegExp(countyMatchPattern(typed), 'i').test(stored)

describe('countyBaseName', () => {
  it('drops a trailing County / Parish word', () => {
    expect(countyBaseName('Collin County')).toBe('Collin')
    expect(countyBaseName(' travis  county ')).toBe('travis')
    expect(countyBaseName('Orleans Parish')).toBe('Orleans')
    expect(countyBaseName('Collin')).toBe('Collin')
    expect(countyBaseName(null)).toBe('')
  })

  it('keeps a name that merely contains the word', () => {
    expect(countyBaseName('County Line')).toBe('County Line')
  })
})

describe('countyMatchPattern', () => {
  it('"Collin" and "Collin County" find the same contacts, in any case', () => {
    for (const typed of ['Collin', 'collin county', 'COLLIN']) {
      expect(matches(typed, 'Collin')).toBe(true)
      expect(matches(typed, 'Collin County')).toBe(true)
      expect(matches(typed, 'collin county')).toBe(true)
    }
  })

  it('never matches another county or a longer name', () => {
    expect(matches('Collin', 'Collins')).toBe(false)
    expect(matches('Collin', 'Dallas')).toBe(false)
    expect(matches('Collin', 'North Collin')).toBe(false)
  })

  it('treats the text literally (no regex injection)', () => {
    expect(matches('.*', 'Collin')).toBe(false)
  })
})
