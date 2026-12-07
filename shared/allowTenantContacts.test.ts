import { describe, expect, it } from 'vitest'
import { parseAllowTenantContacts } from './allowTenantContacts'

describe('parseAllowTenantContacts', () => {
  it('defaults ON when the registry field is missing (existing tenants)', () => {
    expect(parseAllowTenantContacts(undefined)).toBe(true)
    expect(parseAllowTenantContacts(null)).toBe(true)
  })

  it('is ON for true', () => {
    expect(parseAllowTenantContacts(true)).toBe(true)
  })

  it('is OFF only for explicit false', () => {
    expect(parseAllowTenantContacts(false)).toBe(false)
  })
})
