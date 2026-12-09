import { describe, expect, it } from 'vitest'
import { buildFlyerVersionHistoryRows } from '../buildFlyerVersionHistoryRows'
import { flyerPrintsWithAeInfo } from '../flyerAePrintNeeds'
import { flyerAeVersionLabel } from '../flyerAeVersionLabel'
import { FlyerAeRevisionError, parseFlyerAeRevision } from '../parseFlyerAeRevision'
import { buildDefaultFlyerAePlacement } from '../buildDefaultFlyerAePlacement'

describe('flyerAeVersionLabel', () => {
  it('names the Original and edited versions', () => {
    expect(flyerAeVersionLabel(0)).toBe('Original')
    expect(flyerAeVersionLabel(undefined)).toBe('Original')
    expect(flyerAeVersionLabel(3)).toBe('Edited v3')
  })
})

describe('parseFlyerAeRevision', () => {
  it('accepts whole numbers ≥ 0 and treats blank as "in use"', () => {
    expect(parseFlyerAeRevision(undefined)).toBeUndefined()
    expect(parseFlyerAeRevision('')).toBeUndefined()
    expect(parseFlyerAeRevision('0')).toBe(0)
    expect(parseFlyerAeRevision(4)).toBe(4)
  })

  it('rejects anything else', () => {
    for (const bad of ['-1', '1.5', 'abc', {}]) {
      expect(() => parseFlyerAeRevision(bad)).toThrow(FlyerAeRevisionError)
    }
  })
})

describe('flyerPrintsWithAeInfo', () => {
  const pdf = { contentType: 'application/pdf', aePlacements: [buildDefaultFlyerAePlacement('name', 0)] }

  it('stamps the version in use only when it has fields', () => {
    expect(flyerPrintsWithAeInfo(pdf)).toBe(true)
    expect(flyerPrintsWithAeInfo({ ...pdf, aePlacements: [] })).toBe(false)
  })

  it('prints the Original as-is and stamps picked edited versions', () => {
    expect(flyerPrintsWithAeInfo({ ...pdf, aePlacements: [] }, 2)).toBe(true)
    expect(flyerPrintsWithAeInfo(pdf, 0)).toBe(false)
    expect(flyerPrintsWithAeInfo({ contentType: 'image/png' }, 2)).toBe(true)
    expect(flyerPrintsWithAeInfo({ contentType: 'image/png' }, 0)).toBe(false)
    expect(flyerPrintsWithAeInfo({ contentType: 'image/webp' }, 2)).toBe(false)
  })

  it('stamps PNG / JPEG flyers that have fields', () => {
    const png = { contentType: 'image/png', aePlacements: pdf.aePlacements }
    expect(flyerPrintsWithAeInfo(png)).toBe(true)
    expect(flyerPrintsWithAeInfo({ ...png, contentType: 'image/gif' })).toBe(false)
  })
})

describe('buildFlyerVersionHistoryRows', () => {
  it('lists edits newest first, then the Original, marking the one in use', () => {
    const rows = buildFlyerVersionHistoryRows({
      aeCurrentRevision: 1,
      aeRevisions: [
        { revision: 2, savedAt: null, savedBy: '', fieldCount: 1, aeFor: 'Dana Lee' },
        { revision: 1, savedAt: null, savedBy: 'Jane', fieldCount: 3, aeFor: 'Whoever prints it' }
      ]
    })
    expect(rows.map((row) => [row.label, row.isCurrent])).toEqual([
      ['Edited v2', false],
      ['Edited v1', true],
      ['Original', false]
    ])
    expect(rows[0]?.detail).toBe('Info: Dana Lee · Saved by Unknown · 1 AE field')
    expect(rows[1]?.detail).toBe('Info: Whoever prints it · Saved by Jane · 3 AE fields')
  })
})
