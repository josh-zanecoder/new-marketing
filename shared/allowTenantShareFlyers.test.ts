import { describe, expect, it } from 'vitest'
import { parseAllowTenantShareFlyers } from './allowTenantShareFlyers'

describe('parseAllowTenantShareFlyers', () => {
  it('is true only for exact true', () => {
    expect(parseAllowTenantShareFlyers(true)).toBe(true)
    expect(parseAllowTenantShareFlyers(false)).toBe(false)
    expect(parseAllowTenantShareFlyers(undefined)).toBe(false)
    expect(parseAllowTenantShareFlyers(null)).toBe(false)
    expect(parseAllowTenantShareFlyers('true')).toBe(false)
    expect(parseAllowTenantShareFlyers(1)).toBe(false)
  })
})
