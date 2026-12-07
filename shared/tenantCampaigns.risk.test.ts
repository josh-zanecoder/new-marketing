import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { toTenantAdminRow } from '../server/utils/registry/tenantAdminRow'
import {
  emptyTenantFeaturePermissionState,
  tenantFeaturePermissionStateFrom,
  TENANT_FEATURE_PERMISSIONS
} from './tenantFeaturePermissions'
import { parseAllowTenantCampaigns } from './allowTenantCampaigns'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Campaigns hide/show — high-risk safety checks', () => {
  it('RISK: existing tenants with no registry field must keep Campaigns ON', () => {
    expect(parseAllowTenantCampaigns(undefined)).toBe(true)
    expect(parseAllowTenantCampaigns(null)).toBe(true)
    expect(emptyTenantFeaturePermissionState().allowTenantCampaigns).toBe(true)
    expect(tenantFeaturePermissionStateFrom(null).allowTenantCampaigns).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantCampaigns).toBe(true)

    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z'
    })
    expect(row?.allowTenantCampaigns).toBe(true)
  })

  it('RISK: explicit false turns Campaigns OFF in parse, admin row, and permissions draft', () => {
    expect(parseAllowTenantCampaigns(false)).toBe(false)
    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z',
      allowTenantCampaigns: false
    })
    expect(row?.allowTenantCampaigns).toBe(false)
    expect(tenantFeaturePermissionStateFrom({ allowTenantCampaigns: false }).allowTenantCampaigns).toBe(
      false
    )
  })

  it('RISK: sidebar must not wait on tenantFlagsLoaded (that flash-hides Campaigns for everyone)', () => {
    const layout = read('app/layouts/default.vue')
    const campaignsBlock = layout.slice(
      layout.indexOf('item.requiresTenantCampaigns'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(campaignsBlock).toContain('return allowTenantCampaigns.value !== false')
    expect(campaignsBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('RISK: pages redirect only after flags load say OFF (no redirect while still loading)', () => {
    const page = read('app/pages/tenant/campaigns/index.vue')
    expect(page).toMatch(/if \(!loaded\) return/)
    expect(page).toMatch(/allowed === false/)
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('allowTenantCampaigns.value !== false')
    expect(page).not.toMatch(/canUseCampaigns = computed\(\s*\(\) => campaignsFlagLoaded/)
  })

  it('RISK: shared campaign APIs are not gated (Custom Marketing keeps working)', () => {
    expect(read('server/api/v1/tenant/campaigns/index.get.ts')).not.toContain('allowTenantCampaigns')
    expect(read('server/api/v1/tenant/campaigns/index.post.ts')).not.toContain(
      'requireTenantCampaigns'
    )
    expect(read('server/api/v1/tenant/campaigns/[id].put.ts')).not.toContain('allowTenantCampaigns')
  })

  it('RISK: each Campaigns page uses a single useDefaultCampaignSender() (no duplicate crash)', () => {
    for (const rel of [
      'app/pages/tenant/campaigns/index.vue',
      'app/pages/tenant/campaigns/add.vue',
      'app/pages/tenant/campaigns/[id].vue',
      'app/pages/tenant/campaigns/edit/[id].vue',
      'app/pages/tenant/campaigns/compare.vue'
    ]) {
      const matches = read(rel).match(/useDefaultCampaignSender\(\)/g) ?? []
      expect(matches.length).toBe(1)
    }
  })

  it('RISK: Permissions panel can PATCH Campaigns via catalog patchPath', () => {
    const campaigns = TENANT_FEATURE_PERMISSIONS.find((p) => p.key === 'allowTenantCampaigns')
    expect(campaigns?.patchPath).toBe('allow-tenant-campaigns')
    expect(read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-campaigns.patch.ts')).toContain(
      'allowTenantCampaigns'
    )
  })

  it('RISK: /me load failure must not hide Campaigns (composable catch keeps default ON)', () => {
    const composable = read('app/composables/useDefaultCampaignSender.ts')
    expect(composable).toMatch(
      /allowTenantEmailTemplates\.value = true[\s\S]*?allowTenantCampaigns\.value = true/
    )
  })

  it('RISK: page hide flag is independent of Status Automation flag', () => {
    const empty = emptyTenantFeaturePermissionState()
    expect(empty.allowTenantCampaigns).toBe(true)
    expect(empty.allowTenantStatusCampaignRules).toBe(false)
  })
})
