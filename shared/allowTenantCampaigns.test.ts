import { describe, expect, it } from 'vitest'
import { parseAllowTenantCampaigns } from './allowTenantCampaigns'

describe('parseAllowTenantCampaigns', () => {
  it('defaults ON when the registry field is missing (existing tenants)', () => {
    expect(parseAllowTenantCampaigns(undefined)).toBe(true)
    expect(parseAllowTenantCampaigns(null)).toBe(true)
  })

  it('is ON for true', () => {
    expect(parseAllowTenantCampaigns(true)).toBe(true)
  })

  it('is OFF only for explicit false', () => {
    expect(parseAllowTenantCampaigns(false)).toBe(false)
  })
})
