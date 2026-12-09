import { describe, expect, it } from 'vitest'
import { parseAllowTenantAiFlyerBrandOverride } from '../allowTenantAiFlyerBrandOverride'
import {
  TENANT_FEATURE_PERMISSION_KEYS,
  TENANT_FEATURE_PERMISSIONS
} from '../tenantFeaturePermissions'

describe('parseAllowTenantAiFlyerBrandOverride', () => {
  it('is only true for literal true', () => {
    expect(parseAllowTenantAiFlyerBrandOverride(true)).toBe(true)
    expect(parseAllowTenantAiFlyerBrandOverride(undefined)).toBe(false)
    expect(parseAllowTenantAiFlyerBrandOverride('true')).toBe(false)
    expect(parseAllowTenantAiFlyerBrandOverride(1)).toBe(false)
  })

  it('is registered as a superadmin tenant feature toggle', () => {
    expect(TENANT_FEATURE_PERMISSION_KEYS).toContain('allowTenantAiFlyerBrandOverride')
    const entry = TENANT_FEATURE_PERMISSIONS.find(
      (p) => p.key === 'allowTenantAiFlyerBrandOverride'
    )
    expect(entry).toMatchObject({
      code: 'flyers:ai-brand-override',
      patchPath: 'allow-tenant-ai-flyer-brand-override'
    })
  })
})
