import { describe, expect, it } from 'vitest'
import {
  canRoleUseStatusCampaignRules,
  parseAllowTenantStatusCampaignRules
} from './allowTenantStatusCampaignRules'

describe('parseAllowTenantStatusCampaignRules', () => {
  it('is on only for an exact boolean true', () => {
    expect(parseAllowTenantStatusCampaignRules(true)).toBe(true)
    expect(parseAllowTenantStatusCampaignRules(false)).toBe(false)
    expect(parseAllowTenantStatusCampaignRules(undefined)).toBe(false)
    expect(parseAllowTenantStatusCampaignRules(null)).toBe(false)
    expect(parseAllowTenantStatusCampaignRules('true')).toBe(false)
    expect(parseAllowTenantStatusCampaignRules(1)).toBe(false)
  })
})

describe('canRoleUseStatusCampaignRules', () => {
  it('allows Marketing and OM roles', () => {
    expect(canRoleUseStatusCampaignRules('marketing')).toBe(true)
    expect(canRoleUseStatusCampaignRules('Marketing Manager')).toBe(true)
    expect(canRoleUseStatusCampaignRules('om')).toBe(true)
    expect(canRoleUseStatusCampaignRules('operations-manager')).toBe(true)
    expect(canRoleUseStatusCampaignRules('Office Manager')).toBe(true)
  })

  it('disables LO, LOA, and other non-Marketing/OM roles', () => {
    expect(canRoleUseStatusCampaignRules('lo')).toBe(false)
    expect(canRoleUseStatusCampaignRules('loa')).toBe(false)
    expect(canRoleUseStatusCampaignRules('broker')).toBe(false)
    expect(canRoleUseStatusCampaignRules('broker-assistant')).toBe(false)
    expect(canRoleUseStatusCampaignRules('loan_officer')).toBe(false)
    expect(canRoleUseStatusCampaignRules('loan-officer-assistant')).toBe(false)
    expect(canRoleUseStatusCampaignRules('processor')).toBe(false)
  })

  it('allows direct tenant sessions without a CRM role', () => {
    expect(canRoleUseStatusCampaignRules('')).toBe(true)
    expect(canRoleUseStatusCampaignRules(undefined)).toBe(true)
    expect(canRoleUseStatusCampaignRules(null)).toBe(true)
  })
})
