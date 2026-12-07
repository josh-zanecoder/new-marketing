import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { toTenantAdminRow } from '../server/utils/registry/tenantAdminRow'
import {
  emptyTenantFeaturePermissionState,
  tenantFeaturePermissionStateFrom,
  TENANT_FEATURE_PERMISSIONS
} from './tenantFeaturePermissions'
import { parseAllowTenantTemplateCategories } from './allowTenantTemplateCategories'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Template categories hide/show — high-risk safety checks', () => {
  it('RISK: existing tenants with no registry field must keep Template categories ON', () => {
    expect(parseAllowTenantTemplateCategories(undefined)).toBe(true)
    expect(parseAllowTenantTemplateCategories(null)).toBe(true)
    expect(emptyTenantFeaturePermissionState().allowTenantTemplateCategories).toBe(true)
    expect(tenantFeaturePermissionStateFrom(null).allowTenantTemplateCategories).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantTemplateCategories).toBe(true)

    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z'
    })
    expect(row?.allowTenantTemplateCategories).toBe(true)
  })

  it('RISK: explicit false turns Template categories OFF in parse, admin row, and permissions draft', () => {
    expect(parseAllowTenantTemplateCategories(false)).toBe(false)
    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z',
      allowTenantTemplateCategories: false
    })
    expect(row?.allowTenantTemplateCategories).toBe(false)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantTemplateCategories: false })
        .allowTenantTemplateCategories
    ).toBe(false)
  })

  it('RISK: sidebar must not wait on tenantFlagsLoaded (that flash-hides Template categories for everyone)', () => {
    const layout = read('app/layouts/default.vue')
    const categoriesBlock = layout.slice(
      layout.indexOf('item.requiresTenantTemplateCategories'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(categoriesBlock).toContain('return allowTenantTemplateCategories.value !== false')
    expect(categoriesBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('RISK: page redirects only after flags load say OFF (no redirect while still loading)', () => {
    const page = read('app/pages/tenant/email-templates/categories.vue')
    expect(page).toMatch(/if \(!loaded\) return/)
    expect(page).toMatch(/allowed === false/)
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('allowTenantTemplateCategories.value !== false')
    expect(page).not.toMatch(
      /canUseTemplateCategories = computed\(\s*\(\) => templateCategoriesFlagLoaded/
    )
  })

  it('RISK: category list GET stays open so Email templates and Flyers keep working', () => {
    expect(read('server/api/v1/tenant/email-template-categories/index.get.ts')).not.toContain(
      'requireTenantTemplateCategories'
    )
    expect(read('server/api/v1/tenant/email-template-categories/index.post.ts')).toContain(
      'requireTenantTemplateCategories'
    )
  })

  it('RISK: Permissions panel can PATCH Template categories via catalog patchPath', () => {
    const categories = TENANT_FEATURE_PERMISSIONS.find(
      (p) => p.key === 'allowTenantTemplateCategories'
    )
    expect(categories?.patchPath).toBe('allow-tenant-template-categories')
    expect(
      read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-template-categories.patch.ts')
    ).toContain('allowTenantTemplateCategories')
  })

  it('RISK: /me load failure must not hide Template categories (composable catch keeps default ON)', () => {
    const composable = read('app/composables/useDefaultCampaignSender.ts')
    expect(composable).toMatch(
      /allowTenantAnalytics\.value = true[\s\S]*?allowTenantTemplateCategories\.value = true/
    )
  })
})
