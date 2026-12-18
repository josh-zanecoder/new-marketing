import { describe, expect, it } from 'vitest'
import { parseAllowTenantAiFlyerComplianceAssets } from '../allowTenantAiFlyerComplianceAssets'
import {
  TENANT_FEATURE_PERMISSION_KEYS,
  TENANT_FEATURE_PERMISSIONS
} from '../tenantFeaturePermissions'

describe('parseAllowTenantAiFlyerComplianceAssets', () => {
  it('is only true for literal true', () => {
    expect(parseAllowTenantAiFlyerComplianceAssets(true)).toBe(true)
    expect(parseAllowTenantAiFlyerComplianceAssets(undefined)).toBe(false)
    expect(parseAllowTenantAiFlyerComplianceAssets('true')).toBe(false)
    expect(parseAllowTenantAiFlyerComplianceAssets(1)).toBe(false)
  })

  it('is registered as a superadmin tenant feature toggle defaulting off', () => {
    expect(TENANT_FEATURE_PERMISSION_KEYS).toContain('allowTenantAiFlyerComplianceAssets')
    const entry = TENANT_FEATURE_PERMISSIONS.find(
      (p) => p.key === 'allowTenantAiFlyerComplianceAssets'
    )
    expect(entry).toMatchObject({
      code: 'flyers:ai-compliance-assets',
      patchPath: 'allow-tenant-ai-flyer-compliance-assets',
      group: 'flyers'
    })
  })
})
