import { describe, expect, it } from 'vitest'
import { filterAiFlyerBrandFontGroups } from '../filterAiFlyerBrandFontGroups'

const groups = [
  { label: 'System', fonts: ['Arial', 'Calibri', 'Poppins'] },
  { label: 'Google', fonts: ['Lexend', 'Lexend Deca', 'Open Sans', 'Poppins', 'Sans Pro'] }
]

describe('filterAiFlyerBrandFontGroups', () => {
  it('returns every group (deduped) for an empty query', () => {
    const result = filterAiFlyerBrandFontGroups(groups, '', { limit: 100 })
    expect(result).toEqual([
      { label: 'System', fonts: ['Arial', 'Calibri', 'Poppins'] },
      { label: 'Google', fonts: ['Lexend', 'Lexend Deca', 'Open Sans', 'Sans Pro'] }
    ])
  })

  it('puts prefix matches before contains matches, case-insensitive', () => {
    const result = filterAiFlyerBrandFontGroups(groups, 'SANS', { limit: 100 })
    expect(result).toEqual([{ label: 'Google', fonts: ['Sans Pro', 'Open Sans'] }])
  })

  it('hides excluded fonts and caps the total', () => {
    const result = filterAiFlyerBrandFontGroups(groups, '', {
      exclude: [' arial ', 'Lexend'],
      limit: 3
    })
    expect(result).toEqual([{ label: 'System', fonts: ['Calibri', 'Poppins'] }, { label: 'Google', fonts: ['Lexend Deca'] }])
  })

  it('returns no groups when nothing matches', () => {
    expect(filterAiFlyerBrandFontGroups(groups, 'zzz', { limit: 10 })).toEqual([])
  })
})
