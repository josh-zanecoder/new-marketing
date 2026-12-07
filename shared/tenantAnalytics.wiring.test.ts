import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyTenantFeaturePermissionState, tenantFeaturePermissionStateFrom } from './tenantFeaturePermissions'
import { parseAllowTenantAnalytics } from './allowTenantAnalytics'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('tenant Marketing Analytics hide/show (default ON — existing tenants unchanged)', () => {
  it('missing registry value stays ON; only explicit false turns Analytics off', () => {
    expect(parseAllowTenantAnalytics(undefined)).toBe(true)
    expect(parseAllowTenantAnalytics(false)).toBe(false)
    expect(emptyTenantFeaturePermissionState().allowTenantAnalytics).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantAnalytics).toBe(true)
    expect(tenantFeaturePermissionStateFrom({ allowTenantAnalytics: false }).allowTenantAnalytics).toBe(
      false
    )
  })

  it('sidebar Marketing Analytics item requires the tenant flag (no load-gate flash hide)', () => {
    const nav = read('app/constants/marketingSidebarNav.ts')
    expect(nav).toContain("to: '/tenant/analytics'")
    expect(nav).toContain("label: 'Marketing Analytics'")
    expect(nav).toContain('requiresTenantAnalytics: true')

    const layout = read('app/layouts/default.vue')
    expect(layout).toContain('allowTenantAnalytics')
    expect(layout).toContain('requiresTenantAnalytics')
    const analyticsBlock = layout.slice(
      layout.indexOf('item.requiresTenantAnalytics'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(analyticsBlock).toContain('return allowTenantAnalytics.value !== false')
    expect(analyticsBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('Marketing Analytics page redirects when the flag is off', () => {
    const page = read('app/pages/tenant/analytics/index.vue')
    expect(page).toContain('allowTenantAnalytics')
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('v-if="canUseAnalytics"')
  })

  it('does not gate shared tracking analytics APIs (those stay under Tracking)', () => {
    expect(read('server/api/v1/tracking/analytics.get.ts')).not.toContain('allowTenantAnalytics')
    expect(read('server/api/v1/tracking/analytics.get.ts')).not.toContain('requireTenantAnalytics')
  })

  it('admin can PATCH allow-tenant-analytics', () => {
    const patch = read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-analytics.patch.ts')
    expect(patch).toContain("typeof body?.allowTenantAnalytics !== 'boolean'")
    expect(patch).toContain('$set: { allowTenantAnalytics }')
  })

  it('catalog lists Marketing Analytics for the admin permissions panel', () => {
    const catalog = read('shared/tenantFeaturePermissions.ts')
    expect(catalog).toContain("'allowTenantAnalytics'")
    expect(catalog).toContain("patchPath: 'allow-tenant-analytics'")
    expect(catalog).toContain("label: 'Marketing Analytics'")
  })
})
