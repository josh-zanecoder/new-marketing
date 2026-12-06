import { describe, expect, it } from 'vitest'
import { parseAllowTenantTracking } from './allowTenantTracking'

describe('parseAllowTenantTracking', () => {
  it('defaults ON when the registry field is missing (existing tenants)', () => {
    expect(parseAllowTenantTracking(undefined)).toBe(true)
    expect(parseAllowTenantTracking(null)).toBe(true)
  })

  it('is ON for true', () => {
    expect(parseAllowTenantTracking(true)).toBe(true)
  })

  it('is OFF only for explicit false', () => {
    expect(parseAllowTenantTracking(false)).toBe(false)
  })
})
