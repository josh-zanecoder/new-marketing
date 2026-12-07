import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyTenantFeaturePermissionState, tenantFeaturePermissionStateFrom } from './tenantFeaturePermissions'
import { parseAllowTenantCustomMarketing } from './allowTenantCustomMarketing'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('tenant Custom Marketing hide/show (default ON — existing tenants unchanged)', () => {
  it('missing registry value stays ON; only explicit false turns Custom Marketing off', () => {
    expect(parseAllowTenantCustomMarketing(undefined)).toBe(true)
    expect(parseAllowTenantCustomMarketing(false)).toBe(false)
    expect(emptyTenantFeaturePermissionState().allowTenantCustomMarketing).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantCustomMarketing).toBe(true)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantCustomMarketing: false }).allowTenantCustomMarketing
    ).toBe(false)
  })

  it('sidebar Custom Marketing item requires the tenant flag (no load-gate flash hide)', () => {
    const nav = read('app/constants/marketingSidebarNav.ts')
    expect(nav).toContain("to: '/tenant/custom-marketing'")
    expect(nav).toContain("label: 'Custom Marketing'")
    expect(nav).toContain('requiresTenantCustomMarketing: true')

    const layout = read('app/layouts/default.vue')
    expect(layout).toContain('allowTenantCustomMarketing')
    expect(layout).toContain('requiresTenantCustomMarketing')
    const customMarketingBlock = layout.slice(
      layout.indexOf('item.requiresTenantCustomMarketing'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(customMarketingBlock).toContain('return allowTenantCustomMarketing.value !== false')
    expect(customMarketingBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('Custom Marketing page redirects when the flag is off', () => {
    const page = read('app/pages/tenant/custom-marketing/index.vue')
    expect(page).toContain('allowTenantCustomMarketing')
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('v-if="canUseCustomMarketing"')
  })

  it('Custom Marketing image upload API requires the flag (dedicated API only)', () => {
    expect(read('server/api/v1/tenant/custom-marketing/images.post.ts')).toContain(
      'requireTenantCustomMarketing'
    )
    expect(read('server/utils/requireTenantCustomMarketing.ts')).toContain(
      'parseAllowTenantCustomMarketing'
    )
    // Do not broadly gate shared campaign / template image upload routes.
    expect(read('server/api/v1/tenant/images/index.post.ts')).not.toContain(
      'requireTenantCustomMarketing'
    )
    expect(read('server/api/v1/tenant/email-templates/images.post.ts')).not.toContain(
      'requireTenantCustomMarketing'
    )
  })

  it('admin can PATCH allow-tenant-custom-marketing', () => {
    const patch = read(
      'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-custom-marketing.patch.ts'
    )
    expect(patch).toContain("typeof body?.allowTenantCustomMarketing !== 'boolean'")
    expect(patch).toContain('$set: { allowTenantCustomMarketing }')
  })

  it('catalog lists Custom Marketing for the admin permissions panel', () => {
    const catalog = read('shared/tenantFeaturePermissions.ts')
    expect(catalog).toContain("'allowTenantCustomMarketing'")
    expect(catalog).toContain("patchPath: 'allow-tenant-custom-marketing'")
    expect(catalog).toContain("label: 'Custom Marketing'")
  })
})
