import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyTenantFeaturePermissionState } from '~~/shared/tenantFeaturePermissions'

const root = resolve(__dirname, '../../../..')
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')

describe('tenant AI flyer compliance assets wiring', () => {
  it('defaults the feature flag to off', () => {
    expect(emptyTenantFeaturePermissionState().allowTenantAiFlyerComplianceAssets).toBe(false)
  })

  it('registers the admin patch route and require gate', () => {
    const patch = read(
      'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-ai-flyer-compliance-assets.patch.ts'
    )
    expect(patch).toContain('allowTenantAiFlyerComplianceAssets')
    expect(patch).toContain('parseAllowTenantAiFlyerComplianceAssets')

    const guard = read('server/utils/aiFlyer/requireTenantAiFlyerComplianceAssets.ts')
    expect(guard).toContain('requireTenantAiFlyers(event)')
    expect(guard).toContain('parseAllowTenantAiFlyerComplianceAssets')
  })

  it('exposes the flag on tenant-me and the admin tenant row', () => {
    expect(read('server/tenant/tenant-me.ts')).toContain('allowTenantAiFlyerComplianceAssets')
    expect(read('server/utils/registry/tenantAdminRow.ts')).toContain(
      'allowTenantAiFlyerComplianceAssets'
    )
    expect(read('app/composables/useDefaultCampaignSender.ts')).toContain(
      'allowTenantAiFlyerComplianceAssets'
    )
  })
})
