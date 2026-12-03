import { describe, expect, it } from 'vitest'
import {
  mergeFlyerAeDirectoryEntries,
  mergeFlyerAeDirectoryEntry
} from '../mergeFlyerAeDirectoryEntries'

const entry = (email: string, name = '', phone = '') => ({ email, name, phone })

describe('mergeFlyerAeDirectoryEntries', () => {
  it('lists CRM handoff AEs even when they own no contacts', () => {
    expect(
      mergeFlyerAeDirectoryEntries(
        [entry('dana@acme.com', 'Dana Lee', '(555) 010-1010'), entry('sam@acme.com', 'Sam Ortiz')],
        [],
        'me@acme.com'
      )
    ).toEqual([
      entry('dana@acme.com', 'Dana Lee', '(555) 010-1010'),
      entry('sam@acme.com', 'Sam Ortiz')
    ])
  })

  it('prefers handoff fields and lets the contact scan fill gaps / add owners', () => {
    expect(
      mergeFlyerAeDirectoryEntries(
        [entry('dana@acme.com', 'Dana Lee', ''), entry('hans@mortdash.com', '', '')],
        [
          entry('dana@acme.com', 'D. Lee', '5550101'),
          entry('hans@mortdash.com', 'hans@mortdash.com', ''),
          entry('zed@acme.com', 'Zed', '')
        ],
        ''
      )
    ).toEqual([
      entry('dana@acme.com', 'Dana Lee', '5550101'),
      entry('hans@mortdash.com', 'Hans', ''),
      entry('zed@acme.com', 'Zed', '')
    ])
  })

  it('drops the signed-in user and sorts by name', () => {
    expect(
      mergeFlyerAeDirectoryEntries(
        [entry('me@acme.com', 'Me'), entry('zoe@acme.com', 'Zoe'), entry('amy@acme.com', 'Amy')],
        [],
        'ME@acme.com'
      ).map((ae) => ae.email)
    ).toEqual(['amy@acme.com', 'zoe@acme.com'])
  })

  it('falls back to the scan alone when there is no handoff list (legacy sessions)', () => {
    expect(mergeFlyerAeDirectoryEntries([], [entry('zed@acme.com', 'Zed')], '')).toEqual([
      entry('zed@acme.com', 'Zed')
    ])
  })
})

describe('mergeFlyerAeDirectoryEntry', () => {
  it('resolves an AE known only to the handoff', () => {
    expect(mergeFlyerAeDirectoryEntry('Dana@Acme.com', entry('dana@acme.com', 'Dana Lee'), null)).toEqual(
      entry('dana@acme.com', 'Dana Lee')
    )
  })

  it('resolves an AE known only to the contact scan', () => {
    expect(mergeFlyerAeDirectoryEntry('zed@acme.com', undefined, entry('zed@acme.com', 'Zed', '5550102'))).toEqual(
      entry('zed@acme.com', 'Zed', '5550102')
    )
  })

  it('is null when neither source knows the email (out of scope)', () => {
    expect(mergeFlyerAeDirectoryEntry('nobody@acme.com', undefined, null)).toBeNull()
    expect(mergeFlyerAeDirectoryEntry('', undefined, null)).toBeNull()
  })
})
