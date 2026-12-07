import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyTenantFeaturePermissionState, tenantFeaturePermissionStateFrom } from './tenantFeaturePermissions'
import { parseAllowTenantRecipientList } from './allowTenantRecipientList'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('tenant Recipient list hide/show (default ON — existing tenants unchanged)', () => {
  it('missing registry value stays ON; only explicit false turns Recipient list off', () => {
    expect(parseAllowTenantRecipientList(undefined)).toBe(true)
    expect(parseAllowTenantRecipientList(false)).toBe(false)
    expect(emptyTenantFeaturePermissionState().allowTenantRecipientList).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantRecipientList).toBe(true)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantRecipientList: false }).allowTenantRecipientList
    ).toBe(false)
  })

  it('sidebar Recipient list item requires the tenant flag (no load-gate flash hide)', () => {
    const nav = read('app/constants/marketingSidebarNav.ts')
    expect(nav).toContain("to: '/tenant/recipient-list'")
    expect(nav).toContain("label: 'Recipient list'")
    expect(nav).toContain('requiresTenantRecipientList: true')

    const layout = read('app/layouts/default.vue')
    expect(layout).toContain('allowTenantRecipientList')
    expect(layout).toContain('requiresTenantRecipientList')
    const recipientListBlock = layout.slice(
      layout.indexOf('item.requiresTenantRecipientList'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(recipientListBlock).toContain('return allowTenantRecipientList.value !== false')
    expect(recipientListBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('Recipient list pages redirect when the flag is off', () => {
    for (const rel of [
      'app/pages/tenant/recipient-list/index.vue',
      'app/pages/tenant/recipient-list/add.vue',
      'app/pages/tenant/recipient-list/[id].vue',
      'app/pages/tenant/recipient-list/edit/[id].vue'
    ]) {
      const page = read(rel)
      expect(page).toContain('allowTenantRecipientList')
      expect(page).toContain("router.replace('/tenant/dashboard')")
      expect(page).toContain('v-if="canUseRecipientList"')
    }
  })

  it('does not gate shared recipient-list APIs (Campaigns / Custom Marketing keep working)', () => {
    expect(read('server/api/v1/tenant/recipient-list/index.get.ts')).not.toContain(
      'allowTenantRecipientList'
    )
    expect(read('server/api/v1/tenant/recipient-list/index.post.ts')).not.toContain(
      'allowTenantRecipientList'
    )
    expect(read('server/api/v1/tenant/recipient-list/[id].get.ts')).not.toContain(
      'allowTenantRecipientList'
    )
  })

  it('admin can PATCH allow-tenant-recipient-list', () => {
    const patch = read(
      'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-recipient-list.patch.ts'
    )
    expect(patch).toContain("typeof body?.allowTenantRecipientList !== 'boolean'")
    expect(patch).toContain('$set: { allowTenantRecipientList }')
  })

  it('catalog lists Recipient list for the admin permissions panel (separate from LO lists)', () => {
    const catalog = read('shared/tenantFeaturePermissions.ts')
    expect(catalog).toContain("'allowTenantRecipientList'")
    expect(catalog).toContain("patchPath: 'allow-tenant-recipient-list'")
    expect(catalog).toContain("label: 'Recipient list'")
    expect(catalog).toContain("'allowTenantLoRecipientLists'")
  })
})
