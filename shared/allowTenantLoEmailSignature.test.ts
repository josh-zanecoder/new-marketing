import { describe, expect, it } from 'vitest'
import { parseAllowTenantLoEmailSignature } from './allowTenantLoEmailSignature'

describe('parseAllowTenantLoEmailSignature', () => {
  it('defaults missing/unknown to false', () => {
    expect(parseAllowTenantLoEmailSignature(undefined)).toBe(false)
    expect(parseAllowTenantLoEmailSignature(null)).toBe(false)
    expect(parseAllowTenantLoEmailSignature('true')).toBe(false)
    expect(parseAllowTenantLoEmailSignature(1)).toBe(false)
  })

  it('only accepts boolean true', () => {
    expect(parseAllowTenantLoEmailSignature(true)).toBe(true)
    expect(parseAllowTenantLoEmailSignature(false)).toBe(false)
  })
})
