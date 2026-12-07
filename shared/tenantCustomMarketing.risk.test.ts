import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { toTenantAdminRow } from '../server/utils/registry/tenantAdminRow'
import {
  emptyTenantFeaturePermissionState,
  tenantFeaturePermissionStateFrom,
  TENANT_FEATURE_PERMISSIONS
} from './tenantFeaturePermissions'
import { parseAllowTenantCustomMarketing } from './allowTenantCustomMarketing'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Custom Marketing hide/show — high-risk safety checks', () => {
  it('RISK: existing tenants with no registry field must keep Custom Marketing ON', () => {
    expect(parseAllowTenantCustomMarketing(undefined)).toBe(true)
    expect(parseAllowTenantCustomMarketing(null)).toBe(true)
    expect(emptyTenantFeaturePermissionState().allowTenantCustomMarketing).toBe(true)
    expect(tenantFeaturePermissionStateFrom(null).allowTenantCustomMarketing).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantCustomMarketing).toBe(true)

    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z'
    })
    expect(row?.allowTenantCustomMarketing).toBe(true)
  })

  it('RISK: explicit false turns Custom Marketing OFF in parse, admin row, and permissions draft', () => {
    expect(parseAllowTenantCustomMarketing(false)).toBe(false)
    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z',
      allowTenantCustomMarketing: false
    })
    expect(row?.allowTenantCustomMarketing).toBe(false)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantCustomMarketing: false }).allowTenantCustomMarketing
    ).toBe(false)
  })

  it('RISK: sidebar must not wait on tenantFlagsLoaded (that flash-hides Custom Marketing for everyone)', () => {
    const layout = read('app/layouts/default.vue')
    const customMarketingBlock = layout.slice(
      layout.indexOf('item.requiresTenantCustomMarketing'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(customMarketingBlock).toContain('return allowTenantCustomMarketing.value !== false')
    expect(customMarketingBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('RISK: page redirects only after flags load say OFF (no redirect while still loading)', () => {
    const page = read('app/pages/tenant/custom-marketing/index.vue')
    expect(page).toMatch(/if \(!loaded\) return/)
    expect(page).toMatch(/allowed === false/)
    expect(page).toContain("router.replace('/tenant/dashboard')")
    // Content uses the flag alone (default ON while loading), not "loaded && …"
    expect(page).toContain('allowTenantCustomMarketing.value !== false')
    expect(page).not.toMatch(
      /canUseCustomMarketing = computed\(\s*\(\) => customMarketingFlagLoaded/
    )
  })

  it('RISK: only the Custom Marketing images API is gated — not shared campaigns/templates/images', () => {
    expect(read('server/api/v1/tenant/custom-marketing/images.post.ts')).toContain(
      'requireTenantCustomMarketing'
    )
    expect(read('server/api/v1/tenant/images/index.post.ts')).not.toContain(
      'requireTenantCustomMarketing'
    )
    expect(read('server/api/v1/tenant/email-templates/images.post.ts')).not.toContain(
      'requireTenantCustomMarketing'
    )
  })

  it('RISK: Permissions panel can PATCH Custom Marketing via catalog patchPath', () => {
    const customMarketing = TENANT_FEATURE_PERMISSIONS.find(
      (p) => p.key === 'allowTenantCustomMarketing'
    )
    expect(customMarketing?.patchPath).toBe('allow-tenant-custom-marketing')
    expect(
      read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-custom-marketing.patch.ts')
    ).toContain('allowTenantCustomMarketing')
  })

  it('RISK: /me load failure must not hide Custom Marketing (composable catch keeps default ON)', () => {
    const composable = read('app/composables/useDefaultCampaignSender.ts')
    expect(composable).toMatch(
      /allowTenantTracking\.value = true[\s\S]*?allowTenantCustomMarketing\.value = true/
    )
  })
})
