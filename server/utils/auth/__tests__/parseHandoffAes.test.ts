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
      { email: 'hans@mortdash.com', name: 'Hans Archer', phone: '(639) 936-0320' },
      { email: 'sam@acme.com', name: '', phone: '' }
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
    ).toEqual([{ email: 'dana@acme.com', name: 'Dana', phone: '' }])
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

  it('round-trips through the session tuple form', () => {
    const entries = [{ email: 'hans@mortdash.com', name: 'Hans', phone: '' }]
    expect(parseHandoffAes(serializeHandoffAes(entries))).toEqual(entries)
  })
})
