import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { toTenantAdminRow } from '../server/utils/registry/tenantAdminRow'
import {
  emptyTenantFeaturePermissionState,
  tenantFeaturePermissionStateFrom,
  TENANT_FEATURE_PERMISSIONS
} from './tenantFeaturePermissions'
import { parseAllowTenantTracking } from './allowTenantTracking'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Tracking hide/show — high-risk safety checks', () => {
  it('RISK: existing tenants with no registry field must keep Tracking ON', () => {
    expect(parseAllowTenantTracking(undefined)).toBe(true)
    expect(parseAllowTenantTracking(null)).toBe(true)
    expect(emptyTenantFeaturePermissionState().allowTenantTracking).toBe(true)
    expect(tenantFeaturePermissionStateFrom(null).allowTenantTracking).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantTracking).toBe(true)

    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z'
    })
    expect(row?.allowTenantTracking).toBe(true)
  })

  it('RISK: explicit false turns Tracking OFF in parse, admin row, and permissions draft', () => {
    expect(parseAllowTenantTracking(false)).toBe(false)
    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z',
      allowTenantTracking: false
    })
    expect(row?.allowTenantTracking).toBe(false)
    expect(tenantFeaturePermissionStateFrom({ allowTenantTracking: false }).allowTenantTracking).toBe(
      false
    )
  })

  it('RISK: sidebar must not wait on tenantFlagsLoaded (that flash-hides Tracking for everyone)', () => {
    const layout = read('app/layouts/default.vue')
    const trackingBlock = layout.slice(
      layout.indexOf('item.requiresTenantTracking'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(trackingBlock).toContain('return allowTenantTracking.value !== false')
    expect(trackingBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('RISK: page redirects only after flags load say OFF (no redirect while still loading)', () => {
    const page = read('app/pages/tenant/tracking/index.vue')
    expect(page).toMatch(/if \(!loaded\) return/)
    expect(page).toMatch(/allowed === false/)
    expect(page).toContain("router.replace('/tenant/dashboard')")
    // Content uses the flag alone (default ON while loading), not "loaded && …"
    expect(page).toContain('allowTenantTracking.value !== false')
    expect(page).not.toMatch(/canUseTracking = computed\(\s*\(\) => trackingFlagLoaded/)
  })

  it('RISK: tenant APIs are gated; admin tracking proxy path is not gated by the same call site', () => {
    const ctx = read('server/utils/tracking/resolveTrackingTenantContext.ts')
    // Registered tenant path calls requireTenantTracking before resolving db.
    expect(ctx).toMatch(
      /isRegisteredTenantAuthContext\(auth\)[\s\S]*?requireTenantTracking[\s\S]*?isAdminAuthContext\(auth\)/
    )
    // Admin branch must not call requireTenantTracking (support can still inspect).
    const adminSlice = ctx.slice(ctx.indexOf('isAdminAuthContext(auth)'))
    expect(adminSlice).not.toContain('requireTenantTracking')
  })

  it('RISK: Permissions panel can PATCH Tracking via catalog patchPath', () => {
    const tracking = TENANT_FEATURE_PERMISSIONS.find((p) => p.key === 'allowTenantTracking')
    expect(tracking?.patchPath).toBe('allow-tenant-tracking')
    expect(read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-tracking.patch.ts')).toContain(
      'allowTenantTracking'
    )
  })

  it('RISK: /me load failure must not hide Tracking (composable catch keeps default ON)', () => {
    const composable = read('app/composables/useDefaultCampaignSender.ts')
    // In the catch block after Status Automation reset, Tracking stays true.
    expect(composable).toMatch(
      /allowTenantStatusCampaignRules\.value = false[\s\S]*?allowTenantTracking\.value = true/
    )
  })
})
