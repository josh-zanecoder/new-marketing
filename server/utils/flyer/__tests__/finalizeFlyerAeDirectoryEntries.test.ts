import { describe, expect, it } from 'vitest'
import {
  finalizeFlyerAeDirectoryEntries,
  findHandoffFlyerAeDirectoryEntry
} from '../finalizeFlyerAeDirectoryEntries'

const entry = (email: string, name = '', phone = '', nmls = '') => ({ email, name, phone, nmls })

describe('finalizeFlyerAeDirectoryEntries', () => {
  it('lists handoff AEs sorted by name, self dropped', () => {
    expect(
      finalizeFlyerAeDirectoryEntries(
        [
          entry('zoe@acme.com', 'Zoe', ''),
          entry('me@acme.com', 'Me', ''),
          entry('amy@acme.com', 'Amy', '(555) 010-1010')
        ],
        'ME@acme.com'
      )
    ).toEqual([entry('amy@acme.com', 'Amy', '(555) 010-1010'), entry('zoe@acme.com', 'Zoe')])
  })

  it('dedupes by email (first wins) and derives a name from the email when missing', () => {
    expect(
      finalizeFlyerAeDirectoryEntries(
        [
          entry('hans.archer@mortdash.com', '', ''),
          entry('HANS.ARCHER@mortdash.com', 'Someone Else', '')
        ],
        ''
      )
    ).toEqual([entry('hans.archer@mortdash.com', 'Hans Archer')])
  })

  it('keeps the email as the name when nothing is name-like', () => {
    expect(finalizeFlyerAeDirectoryEntries([entry('12345@acme.com')], '')).toEqual([
      entry('12345@acme.com', '12345@acme.com')
    ])
  })

  it('drops rows without an email', () => {
    expect(finalizeFlyerAeDirectoryEntries([entry('nope', 'Nope'), entry('', 'Empty')], '')).toEqual([])
  })
})

describe('finalizeFlyerAeDirectoryEntries NMLS', () => {
  it('keeps the trimmed NMLS id from the handoff entry', () => {
    expect(
      finalizeFlyerAeDirectoryEntries([entry('lo@acme.com', 'Lo Officer', '', ' 123456 ')], '')
    ).toEqual([entry('lo@acme.com', 'Lo Officer', '', '123456')])
  })
})

describe('findHandoffFlyerAeDirectoryEntry', () => {
  it('finds an AE case-insensitively and derives the name when missing', () => {
    expect(
      findHandoffFlyerAeDirectoryEntry([entry('Dana@Acme.com', 'Dana Lee')], 'dana@acme.com')
    ).toEqual(entry('dana@acme.com', 'Dana Lee'))
    expect(findHandoffFlyerAeDirectoryEntry([entry('zed@acme.com')], 'zed@acme.com')).toEqual(
      entry('zed@acme.com', 'Zed')
    )
  })

  it('is null when the handoff list does not include the email', () => {
    expect(findHandoffFlyerAeDirectoryEntry([entry('dana@acme.com', 'Dana')], 'nobody@acme.com')).toBeNull()
    expect(findHandoffFlyerAeDirectoryEntry([], '')).toBeNull()
  })
})
