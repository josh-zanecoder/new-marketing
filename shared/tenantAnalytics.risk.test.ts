import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { toTenantAdminRow } from '../server/utils/registry/tenantAdminRow'
import {
  emptyTenantFeaturePermissionState,
  tenantFeaturePermissionStateFrom,
  TENANT_FEATURE_PERMISSIONS
} from './tenantFeaturePermissions'
import { parseAllowTenantAnalytics } from './allowTenantAnalytics'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Marketing Analytics hide/show — high-risk safety checks', () => {
  it('RISK: existing tenants with no registry field must keep Analytics ON', () => {
    expect(parseAllowTenantAnalytics(undefined)).toBe(true)
    expect(parseAllowTenantAnalytics(null)).toBe(true)
    expect(emptyTenantFeaturePermissionState().allowTenantAnalytics).toBe(true)
    expect(tenantFeaturePermissionStateFrom(null).allowTenantAnalytics).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantAnalytics).toBe(true)

    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z'
    })
    expect(row?.allowTenantAnalytics).toBe(true)
  })

  it('RISK: explicit false turns Analytics OFF in parse, admin row, and permissions draft', () => {
    expect(parseAllowTenantAnalytics(false)).toBe(false)
    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z',
      allowTenantAnalytics: false
    })
    expect(row?.allowTenantAnalytics).toBe(false)
    expect(tenantFeaturePermissionStateFrom({ allowTenantAnalytics: false }).allowTenantAnalytics).toBe(
      false
    )
  })

  it('RISK: sidebar must not wait on tenantFlagsLoaded (that flash-hides Analytics for everyone)', () => {
    const layout = read('app/layouts/default.vue')
    const analyticsBlock = layout.slice(
      layout.indexOf('item.requiresTenantAnalytics'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(analyticsBlock).toContain('return allowTenantAnalytics.value !== false')
    expect(analyticsBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('RISK: page redirects only after flags load say OFF (no redirect while still loading)', () => {
    const page = read('app/pages/tenant/analytics/index.vue')
    expect(page).toMatch(/if \(!loaded\) return/)
    expect(page).toMatch(/allowed === false/)
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('allowTenantAnalytics.value !== false')
    expect(page).not.toMatch(/canUseAnalytics = computed\(\s*\(\) => analyticsFlagLoaded/)
  })

  it('RISK: shared tracking analytics/sync APIs are not gated by Analytics flag', () => {
    expect(read('server/api/v1/tracking/analytics.get.ts')).not.toContain('allowTenantAnalytics')
    expect(read('server/api/v1/tracking/sync.post.ts')).not.toContain('allowTenantAnalytics')
  })

  it('RISK: Permissions panel can PATCH Analytics via catalog patchPath', () => {
    const analytics = TENANT_FEATURE_PERMISSIONS.find((p) => p.key === 'allowTenantAnalytics')
    expect(analytics?.patchPath).toBe('allow-tenant-analytics')
    expect(read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-analytics.patch.ts')).toContain(
      'allowTenantAnalytics'
    )
  })

  it('RISK: /me load failure must not hide Analytics (composable catch keeps default ON)', () => {
    const composable = read('app/composables/useDefaultCampaignSender.ts')
    expect(composable).toMatch(
      /allowTenantCustomMarketing\.value = true[\s\S]*?allowTenantAnalytics\.value = true/
    )
  })
})
