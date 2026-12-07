import { describe, expect, it } from 'vitest'
import { parseAllowTenantEmailTemplates } from './allowTenantEmailTemplates'

describe('parseAllowTenantEmailTemplates', () => {
  it('defaults ON when the registry field is missing (existing tenants)', () => {
    expect(parseAllowTenantEmailTemplates(undefined)).toBe(true)
    expect(parseAllowTenantEmailTemplates(null)).toBe(true)
  })

  it('is ON for true', () => {
    expect(parseAllowTenantEmailTemplates(true)).toBe(true)
  })

  it('is OFF only for explicit false', () => {
    expect(parseAllowTenantEmailTemplates(false)).toBe(false)
  })
})
