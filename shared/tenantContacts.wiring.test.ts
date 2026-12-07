import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyTenantFeaturePermissionState, tenantFeaturePermissionStateFrom } from './tenantFeaturePermissions'
import { parseAllowTenantContacts } from './allowTenantContacts'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('tenant Contacts hide/show (default ON — existing tenants unchanged)', () => {
  it('missing registry value stays ON; only explicit false turns Contacts off', () => {
    expect(parseAllowTenantContacts(undefined)).toBe(true)
    expect(parseAllowTenantContacts(false)).toBe(false)
    expect(emptyTenantFeaturePermissionState().allowTenantContacts).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantContacts).toBe(true)
    expect(tenantFeaturePermissionStateFrom({ allowTenantContacts: false }).allowTenantContacts).toBe(false)
  })

  it('sidebar Contacts item requires the tenant flag (no load-gate flash hide)', () => {
    const nav = read('app/constants/marketingSidebarNav.ts')
    expect(nav).toContain("to: '/tenant/contacts'")
    expect(nav).toContain("label: 'Contacts'")
    expect(nav).toContain('requiresTenantContacts: true')

    const layout = read('app/layouts/default.vue')
    expect(layout).toContain('allowTenantContacts')
    expect(layout).toContain('requiresTenantContacts')
    const contactsBlock = layout.slice(
      layout.indexOf('item.requiresTenantContacts'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(contactsBlock).toContain('return allowTenantContacts.value !== false')
    expect(contactsBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('Contacts page redirects when the flag is off', () => {
    const page = read('app/pages/tenant/contacts/index.vue')
    expect(page).toContain('allowTenantContacts')
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('v-if="canUseContacts"')
  })

  it('does not gate shared contact APIs (Campaigns / Recipient lists keep working)', () => {
    expect(read('server/api/v1/tenant/contacts/index.get.ts')).not.toContain('allowTenantContacts')
    expect(read('server/api/v1/tenant/contacts/index.post.ts')).not.toContain('allowTenantContacts')
    expect(read('server/api/v1/tenant/contacts/[id].get.ts')).not.toContain('allowTenantContacts')
  })

  it('admin can PATCH allow-tenant-contacts', () => {
    const patch = read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-contacts.patch.ts')
    expect(patch).toContain("typeof body?.allowTenantContacts !== 'boolean'")
    expect(patch).toContain('$set: { allowTenantContacts }')
  })

  it('catalog lists Contacts for the admin permissions panel (separate from Add contact types)', () => {
    const catalog = read('shared/tenantFeaturePermissions.ts')
    expect(catalog).toContain("'allowTenantContacts'")
    expect(catalog).toContain("patchPath: 'allow-tenant-contacts'")
    expect(catalog).toContain("code: 'contacts:page'")
    expect(catalog).toContain("'allowTenantAddContactType'")
  })
})
