import { describe, expect, it } from 'vitest'
import {
  buildFlyerAePrintRequest,
  editFlyerAeSelectionValue,
  emptyFlyerAeValues,
  filterFlyerAeDirectory,
  flyerAePrintPreviewValues,
  selectFlyerAePrintSource,
  type FlyerAePrintSelection
} from '../flyerAePrintSelection'

const dana = { email: 'dana@acme.com', name: 'Dana Lee', phone: '5550101234', nmls: '' }
const sam = { email: 'sam@acme.com', name: 'Sam Ortiz', phone: '', nmls: '' }
const self = { name: 'Me Myself', phone: '5550001234', email: 'me@acme.com', nmls: '' }

function selection(overrides: Partial<FlyerAePrintSelection>): FlyerAePrintSelection {
  return { source: 'self', self, ae: null, manual: emptyFlyerAeValues(), ...overrides }
}

describe('filterFlyerAeDirectory', () => {
  it('matches name, email or phone case-insensitively', () => {
    expect(filterFlyerAeDirectory([dana, sam], 'ORTIZ')).toEqual([sam])
    expect(filterFlyerAeDirectory([dana, sam], '0101')).toEqual([dana])
    expect(filterFlyerAeDirectory([dana, sam], '  ')).toEqual([dana, sam])
  })
})

describe('NMLS on directory entries', () => {
  const lo = { email: 'lo@acme.com', name: 'Lo Officer', phone: '', nmls: '123456' }

  it('matches the NMLS id in search', () => {
    expect(filterFlyerAeDirectory([dana, lo], '123456')).toEqual([lo])
  })

  it('previews the picked LO NMLS as "NMLS #id"', () => {
    expect(flyerAePrintPreviewValues(selection({ source: 'ae', ae: lo })).nmls).toBe('NMLS #123456')
  })
})

describe('flyerAePrintPreviewValues', () => {
  it('shows my info, the chosen AE, or the typed values (phones in US format)', () => {
    expect(flyerAePrintPreviewValues(selection({}))).toEqual({
      name: 'Me Myself',
      phone: '(555) 000-1234',
      email: 'me@acme.com',
      nmls: ''
    })
    expect(flyerAePrintPreviewValues(selection({ source: 'ae', ae: dana }))).toEqual({
      name: 'Dana Lee',
      phone: '(555) 010-1234',
      email: 'dana@acme.com',
      nmls: ''
    })
    expect(flyerAePrintPreviewValues(selection({ source: 'ae' }))).toEqual(emptyFlyerAeValues())
    expect(
      flyerAePrintPreviewValues(
        selection({ source: 'manual', manual: { name: ' Pat ', phone: '', email: '', nmls: '' } })
      )
    ).toEqual({ name: 'Pat', phone: '', email: '', nmls: '' })
  })
})

describe('editFlyerAeSelectionValue', () => {
  it('editing on a specific AE starts from that AE and saves as typed-in values', () => {
    const next = editFlyerAeSelectionValue(
      selection({ source: 'ae', ae: dana }),
      'phone',
      '5559991234'
    )
    expect(next.source).toBe('manual')
    expect(next.manual).toEqual({
      name: 'Dana Lee',
      phone: '(555) 999-1234',
      email: 'dana@acme.com',
      nmls: ''
    })
    expect(next.ae).toEqual(dana)
    expect(buildFlyerAePrintRequest(next)).toEqual({
      source: 'manual',
      values: { name: 'Dana Lee', phone: '(555) 999-1234', email: 'dana@acme.com', nmls: '' }
    })
  })

  it('editing on whoever-prints-it starts from my info and saves as typed-in values', () => {
    const next = editFlyerAeSelectionValue(selection({}), 'name', 'Me Edited')
    expect(next.source).toBe('manual')
    expect(next.manual).toEqual({
      name: 'Me Edited',
      phone: '(555) 000-1234',
      email: 'me@acme.com',
      nmls: ''
    })
  })

  it('editing typed-in values stays typed-in', () => {
    const next = editFlyerAeSelectionValue(
      selection({ source: 'manual', manual: { name: 'Pat', phone: '', email: '', nmls: '' } }),
      'email',
      'pat@acme.com'
    )
    expect(next.source).toBe('manual')
    expect(next.manual).toEqual({ name: 'Pat', phone: '', email: 'pat@acme.com', nmls: '' })
  })
})

describe('buildFlyerAePrintRequest', () => {
  it('builds a request per source', () => {
    expect(buildFlyerAePrintRequest(selection({}))).toEqual({ source: 'self' })
    expect(buildFlyerAePrintRequest(selection({ source: 'ae', ae: dana }))).toEqual({
      source: 'ae',
      aeEmail: 'dana@acme.com'
    })
    expect(
      buildFlyerAePrintRequest(
        selection({ source: 'manual', manual: { name: 'Pat', phone: '', email: '', nmls: '' } })
      )
    ).toEqual({ source: 'manual', values: { name: 'Pat', phone: '', email: '', nmls: '' } })
  })

  it('returns null while the choice is incomplete', () => {
    expect(buildFlyerAePrintRequest(selection({ source: 'ae' }))).toBeNull()
    expect(buildFlyerAePrintRequest(selection({ source: 'manual' }))).toBeNull()
  })
})

describe('selectFlyerAePrintSource', () => {
  it('clears the typed fields when switching to Type it in', () => {
    const next = selectFlyerAePrintSource(selection({ source: 'ae', ae: dana }), 'manual')
    expect(next.source).toBe('manual')
    expect(next.manual).toEqual(emptyFlyerAeValues())
    // The picked AE stays selected, so switching back restores the AE for printing.
    expect(next.ae).toEqual(dana)
  })

  it('keeps other state when switching to an AE or whoever prints it', () => {
    const typed = selection({ source: 'manual', manual: { name: 'Pat', phone: '', email: '', nmls: '' } })
    expect(selectFlyerAePrintSource(typed, 'self').manual).toEqual({ name: 'Pat', phone: '', email: '', nmls: '' })
    expect(selectFlyerAePrintSource(typed, 'ae').source).toBe('ae')
  })
})
