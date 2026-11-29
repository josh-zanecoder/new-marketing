import { describe, expect, it } from 'vitest'
import { parseAllowTenantMarketingFlyers } from './allowTenantMarketingFlyers'

describe('parseAllowTenantMarketingFlyers', () => {
  it('returns true only for exact boolean true', () => {
    expect(parseAllowTenantMarketingFlyers(true)).toBe(true)
    expect(parseAllowTenantMarketingFlyers(false)).toBe(false)
    expect(parseAllowTenantMarketingFlyers(undefined)).toBe(false)
    expect(parseAllowTenantMarketingFlyers(null)).toBe(false)
    expect(parseAllowTenantMarketingFlyers('true')).toBe(false)
    expect(parseAllowTenantMarketingFlyers(1)).toBe(false)
  })
})
