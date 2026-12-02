import { describe, expect, it } from 'vitest'
import {
  US_STATES,
  findUsState,
  usStateCode,
  usStateFilterOptions,
  usStateMatchValues
} from '../usStates'

describe('US_STATES', () => {
  it('lists all 50 states plus DC and the territories, once each', () => {
    const codes = US_STATES.map((s) => s.code)
    expect(new Set(codes).size).toBe(codes.length)
    expect(codes).toEqual(expect.arrayContaining(['TX', 'CA', 'NY', 'FL', 'AK', 'HI', 'DC', 'PR']))
    expect(US_STATES.filter((s) => !['DC', 'AS', 'GU', 'MP', 'PR', 'VI'].includes(s.code))).toHaveLength(50)
  })
})

describe('usStateCode / findUsState', () => {
  it.each([
    ['TX', 'TX'],
    ['tx', 'TX'],
    [' Texas ', 'TX'],
    ['TEXAS', 'TX'],
    ['New  York', 'NY'],
    ['n.y.', 'NY'],
    ['Washington DC', 'DC'],
    ['District of Columbia', 'DC'],
    ['Virgin Islands', 'VI']
  ])('%s -> %s', (input, expected) => {
    expect(usStateCode(input)).toBe(expected)
  })

  it('is null for non-states and empty values', () => {
    expect(usStateCode('Ontario')).toBeNull()
    expect(usStateCode('')).toBeNull()
    expect(usStateCode(null)).toBeNull()
    expect(findUsState(undefined)).toBeNull()
  })
})

describe('usStateMatchValues', () => {
  it('gives both the code and the full name', () => {
    expect(usStateMatchValues('tx')).toEqual(['TX', 'Texas'])
    expect(usStateMatchValues('Texas')).toEqual(['TX', 'Texas'])
  })

  it('keeps an unknown value as typed and drops empty input', () => {
    expect(usStateMatchValues(' Ontario ')).toEqual(['Ontario'])
    expect(usStateMatchValues('')).toEqual([])
  })
})

describe('usStateFilterOptions', () => {
  it('offers every state even when no contact has one', () => {
    const options = usStateFilterOptions([])
    expect(options).toHaveLength(US_STATES.length)
    expect(options.find((o) => o.value === 'TX')).toEqual({ value: 'TX', label: 'TX — Texas' })
  })

  it('does not repeat a state the contacts hold as "Texas" or "tx"', () => {
    const options = usStateFilterOptions(['Texas', 'tx', 'TX'])
    expect(options.filter((o) => o.value.toLowerCase() === 'tx' || o.label.includes('Texas'))).toHaveLength(1)
  })

  it('adds other values contacts hold (non-US) once, after the states', () => {
    const options = usStateFilterOptions(['Ontario', 'ontario', ' ', 'Alberta'])
    expect(options.slice(US_STATES.length)).toEqual([
      { value: 'Alberta', label: 'Alberta' },
      { value: 'Ontario', label: 'Ontario' }
    ])
  })
})
