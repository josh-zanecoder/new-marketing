import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { emptyTenantFeaturePermissionState, tenantFeaturePermissionStateFrom } from './tenantFeaturePermissions'
import { parseAllowTenantEmailTemplates } from './allowTenantEmailTemplates'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('tenant Email templates hide/show (default ON — existing tenants unchanged)', () => {
  it('missing registry value stays ON; only explicit false turns Email templates off', () => {
    expect(parseAllowTenantEmailTemplates(undefined)).toBe(true)
    expect(parseAllowTenantEmailTemplates(false)).toBe(false)
    expect(emptyTenantFeaturePermissionState().allowTenantEmailTemplates).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantEmailTemplates).toBe(true)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantEmailTemplates: false }).allowTenantEmailTemplates
    ).toBe(false)
  })

  it('sidebar Email templates item requires the tenant flag (no load-gate flash hide)', () => {
    const nav = read('app/constants/marketingSidebarNav.ts')
    expect(nav).toContain("to: '/tenant/email-templates'")
    expect(nav).toContain("label: 'Email templates'")
    expect(nav).toContain('requiresTenantEmailTemplates: true')

    const layout = read('app/layouts/default.vue')
    expect(layout).toContain('allowTenantEmailTemplates')
    expect(layout).toContain('requiresTenantEmailTemplates')
    const emailTemplatesBlock = layout.slice(
      layout.indexOf('item.requiresTenantEmailTemplates'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(emailTemplatesBlock).toContain('return allowTenantEmailTemplates.value !== false')
    expect(emailTemplatesBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('Email templates library and add pages redirect when the flag is off', () => {
    for (const rel of [
      'app/pages/tenant/email-templates/index.vue',
      'app/pages/tenant/email-templates/add.vue'
    ]) {
      const page = read(rel)
      expect(page).toContain('allowTenantEmailTemplates')
      expect(page).toContain("router.replace('/tenant/dashboard')")
      expect(page).toContain('v-if="canUseEmailTemplates"')
    }
  })

  it('does not gate Template approvals / categories pages with this flag (they have their own)', () => {
    expect(read('app/pages/tenant/email-templates/approvals.vue')).not.toContain(
      'allowTenantEmailTemplates'
    )
    expect(read('app/pages/tenant/email-templates/categories.vue')).not.toContain(
      'canUseEmailTemplates'
    )
  })

  it('does not gate shared email-template APIs (Campaigns / builders keep working)', () => {
    expect(read('server/api/v1/tenant/email-templates/index.get.ts')).not.toContain(
      'allowTenantEmailTemplates'
    )
    expect(read('server/api/v1/tenant/email-templates/index.post.ts')).not.toContain(
      'allowTenantEmailTemplates'
    )
    expect(read('server/api/v1/tenant/email-templates/[id].get.ts')).not.toContain(
      'allowTenantEmailTemplates'
    )
  })

  it('admin can PATCH allow-tenant-email-templates', () => {
    const patch = read(
      'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-email-templates.patch.ts'
    )
    expect(patch).toContain("typeof body?.allowTenantEmailTemplates !== 'boolean'")
    expect(patch).toContain('$set: { allowTenantEmailTemplates }')
  })

  it('catalog lists Email templates for the admin permissions panel', () => {
    const catalog = read('shared/tenantFeaturePermissions.ts')
    expect(catalog).toContain("'allowTenantEmailTemplates'")
    expect(catalog).toContain("patchPath: 'allow-tenant-email-templates'")
    expect(catalog).toContain("code: 'email-templates:page'")
  })
})
