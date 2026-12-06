import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyTenantFeaturePermissionState, tenantFeaturePermissionStateFrom } from './tenantFeaturePermissions'
import { parseAllowTenantTracking } from './allowTenantTracking'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('tenant Tracking hide/show (default ON — existing tenants unchanged)', () => {
  it('missing registry value stays ON; only explicit false turns Tracking off', () => {
    expect(parseAllowTenantTracking(undefined)).toBe(true)
    expect(parseAllowTenantTracking(false)).toBe(false)
    expect(emptyTenantFeaturePermissionState().allowTenantTracking).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantTracking).toBe(true)
    expect(tenantFeaturePermissionStateFrom({ allowTenantTracking: false }).allowTenantTracking).toBe(false)
  })

  it('sidebar Tracking item requires the tenant Tracking flag (no load-gate flash hide)', () => {
    const nav = read('app/constants/marketingSidebarNav.ts')
    expect(nav).toContain("to: '/tenant/tracking'")
    expect(nav).toContain("label: 'Tracking'")
    expect(nav).toContain('requiresTenantTracking: true')

    const layout = read('app/layouts/default.vue')
    expect(layout).toContain('allowTenantTracking')
    expect(layout).toContain('requiresTenantTracking')
    const trackingBlock = layout.slice(
      layout.indexOf('item.requiresTenantTracking'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(trackingBlock).toContain('return allowTenantTracking.value !== false')
    expect(trackingBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('Tracking page redirects when the flag is off', () => {
    const page = read('app/pages/tenant/tracking/index.vue')
    expect(page).toContain('allowTenantTracking')
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('v-if="canUseTracking"')
  })

  it('tenant tracking context requires the Tracking flag (API gate)', () => {
    expect(read('server/utils/tracking/resolveTrackingTenantContext.ts')).toContain(
      'requireTenantTracking'
    )
    expect(read('server/utils/requireTenantTracking.ts')).toContain('parseAllowTenantTracking')
  })

  it('admin can PATCH allow-tenant-tracking', () => {
    const patch = read(
      'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-tracking.patch.ts'
    )
    expect(patch).toContain("typeof body?.allowTenantTracking !== 'boolean'")
    expect(patch).toContain('$set: { allowTenantTracking }')
  })

  it('catalog lists Tracking for the admin permissions panel', () => {
    const catalog = read('shared/tenantFeaturePermissions.ts')
    expect(catalog).toContain("'allowTenantTracking'")
    expect(catalog).toContain("patchPath: 'allow-tenant-tracking'")
    expect(catalog).toContain("label: 'Tracking'")
  })
})
