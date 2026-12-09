import { describe, expect, it } from 'vitest'
import { MAX_HANDOFF_AES_IN_SESSION } from '@server/constants/handoffAes.constants'
import { parseHandoffAes, serializeHandoffAes } from '../parseHandoffAes'

describe('parseHandoffAes', () => {
  it('reads [email, name, phone] tuples', () => {
    expect(
      parseHandoffAes([
        [' Hans@Mortdash.com ', ' Hans Archer ', '(639) 936-0320'],
        ['sam@acme.com', '', '']
      ])
    ).toEqual([
      { email: 'hans@mortdash.com', name: 'Hans Archer', phone: '(639) 936-0320', nmls: '' },
      { email: 'sam@acme.com', name: '', phone: '', nmls: '' }
    ])
  })

  it('drops malformed rows, bad emails and duplicates', () => {
    expect(
      parseHandoffAes([
        'hans@mortdash.com',
        null,
        ['nope', 'No Email', ''],
        ['dana@acme.com', 'Dana', ''],
        ['DANA@acme.com', 'Dana Again', ''],
        [42, 'Number', '']
      ])
    ).toEqual([{ email: 'dana@acme.com', name: 'Dana', phone: '', nmls: '' }])
  })

  it('ignores anything that is not an array', () => {
    expect(parseHandoffAes(undefined)).toEqual([])
    expect(parseHandoffAes({ aes: [] })).toEqual([])
    expect(parseHandoffAes('x')).toEqual([])
  })

  it('caps the list and trims long names', () => {
    const many = Array.from({ length: MAX_HANDOFF_AES_IN_SESSION + 5 }, (_, i) => [
      `ae${i}@acme.com`,
      'n'.repeat(200),
      ''
    ])
    const parsed = parseHandoffAes(many)
    expect(parsed).toHaveLength(MAX_HANDOFF_AES_IN_SESSION)
    expect(parsed[0]?.name).toHaveLength(80)
  })

  it('reads the optional 4th NMLS slot from Retail', () => {
    expect(parseHandoffAes([['lo@acme.com', 'Lo Officer', '', ' 123456 ']])).toEqual([
      { email: 'lo@acme.com', name: 'Lo Officer', phone: '', nmls: '123456' }
    ])
  })

  it('stores NMLS in the session tuple only when present', () => {
    expect(
      serializeHandoffAes([
        { email: 'lo@acme.com', name: 'Lo', phone: '', nmls: '123456' },
        { email: 'ae@acme.com', name: 'Ae', phone: '', nmls: '' }
      ])
    ).toEqual([
      ['lo@acme.com', 'Lo', '', '123456'],
      ['ae@acme.com', 'Ae', '']
    ])
  })

  it('round-trips through the session tuple form', () => {
    const entries = [{ email: 'hans@mortdash.com', name: 'Hans', phone: '', nmls: '' }]
    expect(parseHandoffAes(serializeHandoffAes(entries))).toEqual(entries)
  })
})
