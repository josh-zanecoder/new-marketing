import { describe, expect, it } from 'vitest'
import { activeContactFilterCount } from '../contactFilterState'

describe('activeContactFilterCount', () => {
  it('is zero when every dropdown is on "all"', () => {
    expect(activeContactFilterCount(['all', 'all', 'all'])).toBe(0)
  })

  it('counts only the dropdowns that limit the list', () => {
    expect(activeContactFilterCount(['subscribed', 'all', 'TX', 'all'])).toBe(2)
  })

  it('treats empty and missing values as not limiting', () => {
    expect(activeContactFilterCount(['', '  ', undefined, null, 'all'])).toBe(0)
  })
})
