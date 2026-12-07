import { describe, expect, it } from 'vitest'
import { parseAllowTenantCustomMarketing } from './allowTenantCustomMarketing'

describe('parseAllowTenantCustomMarketing', () => {
  it('defaults ON when the registry field is missing (existing tenants)', () => {
    expect(parseAllowTenantCustomMarketing(undefined)).toBe(true)
    expect(parseAllowTenantCustomMarketing(null)).toBe(true)
  })

  it('is ON for true', () => {
    expect(parseAllowTenantCustomMarketing(true)).toBe(true)
  })

  it('is OFF only for explicit false', () => {
    expect(parseAllowTenantCustomMarketing(false)).toBe(false)
  })
})
