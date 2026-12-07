import { describe, expect, it } from 'vitest'
import { parseAllowTenantTemplateCategories } from './allowTenantTemplateCategories'

describe('parseAllowTenantTemplateCategories', () => {
  it('defaults ON when the registry field is missing (existing tenants)', () => {
    expect(parseAllowTenantTemplateCategories(undefined)).toBe(true)
    expect(parseAllowTenantTemplateCategories(null)).toBe(true)
  })

  it('is ON for true', () => {
    expect(parseAllowTenantTemplateCategories(true)).toBe(true)
  })

  it('is OFF only for explicit false', () => {
    expect(parseAllowTenantTemplateCategories(false)).toBe(false)
  })
})
