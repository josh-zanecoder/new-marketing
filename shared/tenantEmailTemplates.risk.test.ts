import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { toTenantAdminRow } from '../server/utils/registry/tenantAdminRow'
import {
  emptyTenantFeaturePermissionState,
  tenantFeaturePermissionStateFrom,
  TENANT_FEATURE_PERMISSIONS
} from './tenantFeaturePermissions'
import { parseAllowTenantEmailTemplates } from './allowTenantEmailTemplates'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Email templates hide/show — high-risk safety checks', () => {
  it('RISK: existing tenants with no registry field must keep Email templates ON', () => {
    expect(parseAllowTenantEmailTemplates(undefined)).toBe(true)
    expect(parseAllowTenantEmailTemplates(null)).toBe(true)
    expect(emptyTenantFeaturePermissionState().allowTenantEmailTemplates).toBe(true)
    expect(tenantFeaturePermissionStateFrom(null).allowTenantEmailTemplates).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantEmailTemplates).toBe(true)

    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z'
    })
    expect(row?.allowTenantEmailTemplates).toBe(true)
  })

  it('RISK: explicit false turns Email templates OFF in parse, admin row, and permissions draft', () => {
    expect(parseAllowTenantEmailTemplates(false)).toBe(false)
    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z',
      allowTenantEmailTemplates: false
    })
    expect(row?.allowTenantEmailTemplates).toBe(false)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantEmailTemplates: false }).allowTenantEmailTemplates
    ).toBe(false)
  })

  it('RISK: sidebar must not wait on tenantFlagsLoaded (that flash-hides Email templates for everyone)', () => {
    const layout = read('app/layouts/default.vue')
    const emailTemplatesBlock = layout.slice(
      layout.indexOf('item.requiresTenantEmailTemplates'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(emailTemplatesBlock).toContain('return allowTenantEmailTemplates.value !== false')
    expect(emailTemplatesBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('RISK: pages redirect only after flags load say OFF (no redirect while still loading)', () => {
    const page = read('app/pages/tenant/email-templates/index.vue')
    expect(page).toMatch(/if \(!loaded\) return/)
    expect(page).toMatch(/allowed === false/)
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('allowTenantEmailTemplates.value !== false')
    expect(page).not.toMatch(
      /canUseEmailTemplates = computed\(\s*\(\) => emailTemplatesFlagLoaded/
    )
  })

  it('RISK: shared email-template APIs are not gated (Campaigns / Custom Marketing / builders keep working)', () => {
    expect(read('server/api/v1/tenant/email-templates/index.get.ts')).not.toContain(
      'allowTenantEmailTemplates'
    )
    expect(read('server/api/v1/tenant/email-templates/[id].get.ts')).not.toContain(
      'allowTenantEmailTemplates'
    )
    expect(read('server/api/v1/tenant/email-templates/index.post.ts')).not.toContain(
      'requireTenantEmailTemplates'
    )
  })

  it('RISK: add.vue uses a single useDefaultCampaignSender() (no duplicate declaration crash)', () => {
    const page = read('app/pages/tenant/email-templates/add.vue')
    const matches = page.match(/useDefaultCampaignSender\(\)/g) ?? []
    expect(matches.length).toBe(1)
  })

  it('RISK: Permissions panel can PATCH Email templates via catalog patchPath', () => {
    const emailTemplates = TENANT_FEATURE_PERMISSIONS.find(
      (p) => p.key === 'allowTenantEmailTemplates'
    )
    expect(emailTemplates?.patchPath).toBe('allow-tenant-email-templates')
    expect(
      read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-email-templates.patch.ts')
    ).toContain('allowTenantEmailTemplates')
  })

  it('RISK: /me load failure must not hide Email templates (composable catch keeps default ON)', () => {
    const composable = read('app/composables/useDefaultCampaignSender.ts')
    expect(composable).toMatch(
      /allowTenantRecipientList\.value = true[\s\S]*?allowTenantEmailTemplates\.value = true/
    )
  })

  it('RISK: page hide flag is independent of Template approval flag', () => {
    const empty = emptyTenantFeaturePermissionState()
    expect(empty.allowTenantEmailTemplates).toBe(true)
    expect(empty.allowTenantTemplateApproval).toBe(false)
  })
})
