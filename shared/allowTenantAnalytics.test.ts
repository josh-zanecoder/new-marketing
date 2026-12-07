import { describe, expect, it } from 'vitest'
import { parseAllowTenantAnalytics } from './allowTenantAnalytics'

describe('parseAllowTenantAnalytics', () => {
  it('defaults ON when the registry field is missing (existing tenants)', () => {
    expect(parseAllowTenantAnalytics(undefined)).toBe(true)
    expect(parseAllowTenantAnalytics(null)).toBe(true)
  })

  it('is ON for true', () => {
    expect(parseAllowTenantAnalytics(true)).toBe(true)
  })

  it('is OFF only for explicit false', () => {
    expect(parseAllowTenantAnalytics(false)).toBe(false)
  })
})
