import { describe, expect, it } from 'vitest'
import { parseAllowTenantRecipientList } from './allowTenantRecipientList'

describe('parseAllowTenantRecipientList', () => {
  it('defaults ON when the registry field is missing (existing tenants)', () => {
    expect(parseAllowTenantRecipientList(undefined)).toBe(true)
    expect(parseAllowTenantRecipientList(null)).toBe(true)
  })

  it('is ON for true', () => {
    expect(parseAllowTenantRecipientList(true)).toBe(true)
  })

  it('is OFF only for explicit false', () => {
    expect(parseAllowTenantRecipientList(false)).toBe(false)
  })
})
