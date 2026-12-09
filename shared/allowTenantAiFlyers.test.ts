import { describe, expect, it } from 'vitest'
import { parseAllowTenantAiFlyers } from './allowTenantAiFlyers'

describe('parseAllowTenantAiFlyers', () => {
  it('returns true only for exact boolean true', () => {
    expect(parseAllowTenantAiFlyers(true)).toBe(true)
    expect(parseAllowTenantAiFlyers(false)).toBe(false)
    expect(parseAllowTenantAiFlyers(undefined)).toBe(false)
    expect(parseAllowTenantAiFlyers(null)).toBe(false)
    expect(parseAllowTenantAiFlyers('true')).toBe(false)
    expect(parseAllowTenantAiFlyers(1)).toBe(false)
  })
})
