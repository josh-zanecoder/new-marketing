import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyTenantFeaturePermissionState, tenantFeaturePermissionStateFrom } from './tenantFeaturePermissions'
import { parseAllowTenantTemplateCategories } from './allowTenantTemplateCategories'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('tenant Template categories hide/show (default ON — existing tenants unchanged)', () => {
  it('missing registry value stays ON; only explicit false turns Template categories off', () => {
    expect(parseAllowTenantTemplateCategories(undefined)).toBe(true)
    expect(parseAllowTenantTemplateCategories(false)).toBe(false)
    expect(emptyTenantFeaturePermissionState().allowTenantTemplateCategories).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantTemplateCategories).toBe(true)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantTemplateCategories: false })
        .allowTenantTemplateCategories
    ).toBe(false)
  })

  it('sidebar Template categories item requires the tenant flag (no load-gate flash hide)', () => {
    const nav = read('app/constants/marketingSidebarNav.ts')
    expect(nav).toContain("to: '/tenant/email-templates/categories'")
    expect(nav).toContain("label: 'Template categories'")
    expect(nav).toContain('requiresTenantTemplateCategories: true')

    const layout = read('app/layouts/default.vue')
    expect(layout).toContain('allowTenantTemplateCategories')
    expect(layout).toContain('requiresTenantTemplateCategories')
    const categoriesBlock = layout.slice(
      layout.indexOf('item.requiresTenantTemplateCategories'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(categoriesBlock).toContain('return allowTenantTemplateCategories.value !== false')
    expect(categoriesBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('Template categories page redirects when the flag is off', () => {
    const page = read('app/pages/tenant/email-templates/categories.vue')
    expect(page).toContain('allowTenantTemplateCategories')
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('v-if="canUseTemplateCategories"')
  })

  it('gates create/update/delete only — list GET stays open for templates/flyers', () => {
    expect(read('server/api/v1/tenant/email-template-categories/index.post.ts')).toContain(
      'requireTenantTemplateCategories'
    )
    expect(read('server/api/v1/tenant/email-template-categories/[id].put.ts')).toContain(
      'requireTenantTemplateCategories'
    )
    expect(read('server/api/v1/tenant/email-template-categories/[id].delete.ts')).toContain(
      'requireTenantTemplateCategories'
    )
    expect(read('server/api/v1/tenant/email-template-categories/index.get.ts')).not.toContain(
      'requireTenantTemplateCategories'
    )
  })

  it('admin can PATCH allow-tenant-template-categories', () => {
    const patch = read(
      'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-template-categories.patch.ts'
    )
    expect(patch).toContain("typeof body?.allowTenantTemplateCategories !== 'boolean'")
    expect(patch).toContain('$set: { allowTenantTemplateCategories }')
  })

  it('catalog lists Template categories for the admin permissions panel', () => {
    const catalog = read('shared/tenantFeaturePermissions.ts')
    expect(catalog).toContain("'allowTenantTemplateCategories'")
    expect(catalog).toContain("patchPath: 'allow-tenant-template-categories'")
    expect(catalog).toContain("label: 'Template categories'")
  })
})
