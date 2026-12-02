import { describe, expect, it } from 'vitest'
import {
  contactAddressFilterOptions,
  contactAddressValues,
  contactMatchesAddressFilter
} from '../contactAddressFilter'

const rows = [
  { address: { state: 'TX', zip: '75001' }, loanPropertyAddress: { state: '', zip: '' } },
  { address: { state: 'ca', zip: '' }, loanPropertyAddress: { state: 'CA', zip: '90210' } },
  { address: null, loanPropertyAddress: { state: 'Texas', zip: '75001' } },
  { address: {}, loanPropertyAddress: undefined }
]

describe('contactAddressValues', () => {
  it('reads both the contact address and the loan property address', () => {
    expect(contactAddressValues(rows[1]!, 'state')).toEqual(['CA', 'CA'])
    expect(contactAddressValues(rows[3]!, 'zip')).toEqual([])
  })

  it('ignores blanks and whitespace', () => {
    expect(contactAddressValues({ address: { zip: '   ' } }, 'zip')).toEqual([])
  })
})

describe('contactAddressFilterOptions', () => {
  it('lists each state once, ignoring case (as the two-letter code), sorted', () => {
    expect(contactAddressFilterOptions(rows, 'state')).toEqual(['CA', 'TX'])
  })

  it('lists ZIP codes from both addresses, once each', () => {
    expect(contactAddressFilterOptions(rows, 'zip')).toEqual(['75001', '90210'])
  })

  it('is empty when no contact has the value', () => {
    expect(contactAddressFilterOptions([{ address: {} }], 'state')).toEqual([])
  })
})

describe('contactMatchesAddressFilter', () => {
  it('lets every contact through when nothing is picked', () => {
    expect(contactMatchesAddressFilter(rows[3]!, 'state', 'all')).toBe(true)
    expect(contactMatchesAddressFilter(rows[3]!, 'state', '')).toBe(true)
  })

  it('matches on the contact address or the loan property address, ignoring case', () => {
    expect(contactMatchesAddressFilter(rows[0]!, 'state', 'TX')).toBe(true)
    expect(contactMatchesAddressFilter(rows[1]!, 'state', 'ca')).toBe(true)
    expect(contactMatchesAddressFilter(rows[2]!, 'zip', '75001')).toBe(true)
  })

  it('rejects contacts that have a different value or none', () => {
    expect(contactMatchesAddressFilter(rows[0]!, 'state', 'CA')).toBe(false)
    expect(contactMatchesAddressFilter(rows[3]!, 'zip', '75001')).toBe(false)
  })
})

describe('state spelling', () => {
  it('"Texas", "tx" and "TX" are one state in the dropdown and in matching', () => {
    const rows = [
      { address: { state: 'Texas' } },
      { loanPropertyAddress: { state: 'tx' } },
      { address: { state: 'TX' } }
    ]
    expect(contactAddressFilterOptions(rows, 'state')).toEqual(['TX'])
    for (const row of rows) {
      expect(contactMatchesAddressFilter(row, 'state', 'TX')).toBe(true)
      expect(contactMatchesAddressFilter(row, 'state', 'Texas')).toBe(true)
      expect(contactMatchesAddressFilter(row, 'state', 'NY')).toBe(false)
    }
  })

  it('keeps a value that is not a US state as it is', () => {
    expect(contactAddressFilterOptions([{ address: { state: 'Ontario' } }], 'state')).toEqual(['Ontario'])
  })

  it('does not rewrite ZIP codes', () => {
    expect(contactAddressFilterOptions([{ address: { zip: '78249' } }], 'zip')).toEqual(['78249'])
  })
})
