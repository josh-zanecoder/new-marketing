import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyTenantFeaturePermissionState, tenantFeaturePermissionStateFrom } from './tenantFeaturePermissions'
import { parseAllowTenantCampaigns } from './allowTenantCampaigns'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('tenant Campaigns hide/show (default ON — existing tenants unchanged)', () => {
  it('missing registry value stays ON; only explicit false turns Campaigns off', () => {
    expect(parseAllowTenantCampaigns(undefined)).toBe(true)
    expect(parseAllowTenantCampaigns(false)).toBe(false)
    expect(emptyTenantFeaturePermissionState().allowTenantCampaigns).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantCampaigns).toBe(true)
    expect(tenantFeaturePermissionStateFrom({ allowTenantCampaigns: false }).allowTenantCampaigns).toBe(
      false
    )
  })

  it('sidebar Campaigns item requires the tenant flag (no load-gate flash hide)', () => {
    const nav = read('app/constants/marketingSidebarNav.ts')
    expect(nav).toContain("to: '/tenant/campaigns'")
    expect(nav).toContain("label: 'Campaigns'")
    expect(nav).toContain('requiresTenantCampaigns: true')

    const layout = read('app/layouts/default.vue')
    expect(layout).toContain('allowTenantCampaigns')
    expect(layout).toContain('requiresTenantCampaigns')
    const campaignsBlock = layout.slice(
      layout.indexOf('item.requiresTenantCampaigns'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(campaignsBlock).toContain('return allowTenantCampaigns.value !== false')
    expect(campaignsBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('Campaigns pages redirect when the flag is off', () => {
    for (const rel of [
      'app/pages/tenant/campaigns/index.vue',
      'app/pages/tenant/campaigns/add.vue',
      'app/pages/tenant/campaigns/[id].vue',
      'app/pages/tenant/campaigns/edit/[id].vue',
      'app/pages/tenant/campaigns/compare.vue'
    ]) {
      const page = read(rel)
      expect(page).toContain('allowTenantCampaigns')
      expect(page).toContain("router.replace('/tenant/dashboard')")
      expect(page).toContain('v-if="canUseCampaigns"')
    }
  })

  it('does not gate shared campaign APIs (Custom Marketing keeps working)', () => {
    expect(read('server/api/v1/tenant/campaigns/index.get.ts')).not.toContain('allowTenantCampaigns')
    expect(read('server/api/v1/tenant/campaigns/index.post.ts')).not.toContain('allowTenantCampaigns')
    expect(read('server/api/v1/tenant/campaigns/[id].get.ts')).not.toContain('allowTenantCampaigns')
  })

  it('admin can PATCH allow-tenant-campaigns', () => {
    const patch = read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-campaigns.patch.ts')
    expect(patch).toContain("typeof body?.allowTenantCampaigns !== 'boolean'")
    expect(patch).toContain('$set: { allowTenantCampaigns }')
  })

  it('catalog lists Campaigns for the admin permissions panel', () => {
    const catalog = read('shared/tenantFeaturePermissions.ts')
    expect(catalog).toContain("'allowTenantCampaigns'")
    expect(catalog).toContain("patchPath: 'allow-tenant-campaigns'")
    expect(catalog).toContain("code: 'campaigns:page'")
  })
})
