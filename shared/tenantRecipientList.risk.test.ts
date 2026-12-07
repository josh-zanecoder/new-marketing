import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { toTenantAdminRow } from '../server/utils/registry/tenantAdminRow'
import {
  emptyTenantFeaturePermissionState,
  tenantFeaturePermissionStateFrom,
  TENANT_FEATURE_PERMISSIONS
} from './tenantFeaturePermissions'
import { parseAllowTenantRecipientList } from './allowTenantRecipientList'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Recipient list hide/show — high-risk safety checks', () => {
  it('RISK: existing tenants with no registry field must keep Recipient list ON', () => {
    expect(parseAllowTenantRecipientList(undefined)).toBe(true)
    expect(parseAllowTenantRecipientList(null)).toBe(true)
    expect(emptyTenantFeaturePermissionState().allowTenantRecipientList).toBe(true)
    expect(tenantFeaturePermissionStateFrom(null).allowTenantRecipientList).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantRecipientList).toBe(true)

    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z'
    })
    expect(row?.allowTenantRecipientList).toBe(true)
  })

  it('RISK: explicit false turns Recipient list OFF in parse, admin row, and permissions draft', () => {
    expect(parseAllowTenantRecipientList(false)).toBe(false)
    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z',
      allowTenantRecipientList: false
    })
    expect(row?.allowTenantRecipientList).toBe(false)
    expect(
      tenantFeaturePermissionStateFrom({ allowTenantRecipientList: false }).allowTenantRecipientList
    ).toBe(false)
  })

  it('RISK: sidebar must not wait on tenantFlagsLoaded (that flash-hides Recipient list for everyone)', () => {
    const layout = read('app/layouts/default.vue')
    const recipientListBlock = layout.slice(
      layout.indexOf('item.requiresTenantRecipientList'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(recipientListBlock).toContain('return allowTenantRecipientList.value !== false')
    expect(recipientListBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('RISK: pages redirect only after flags load say OFF (no redirect while still loading)', () => {
    const page = read('app/pages/tenant/recipient-list/index.vue')
    expect(page).toMatch(/if \(!loaded\) return/)
    expect(page).toMatch(/allowed === false/)
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('allowTenantRecipientList.value !== false')
    expect(page).not.toMatch(
      /canUseRecipientList = computed\(\s*\(\) => recipientListFlagLoaded/
    )
  })

  it('RISK: shared recipient-list APIs are not gated (Campaigns / Custom Marketing keep working)', () => {
    expect(read('server/api/v1/tenant/recipient-list/index.get.ts')).not.toContain(
      'allowTenantRecipientList'
    )
    expect(read('server/api/v1/tenant/recipient-list/index.post.ts')).not.toContain(
      'requireTenantRecipientList'
    )
    expect(read('server/api/v1/tenant/recipient-list/[id].get.ts')).not.toContain(
      'allowTenantRecipientList'
    )
    expect(read('server/api/v1/tenant/recipient-list/preview.post.ts')).not.toContain(
      'allowTenantRecipientList'
    )
  })

  it('RISK: Permissions panel can PATCH Recipient list via catalog patchPath', () => {
    const recipientList = TENANT_FEATURE_PERMISSIONS.find(
      (p) => p.key === 'allowTenantRecipientList'
    )
    expect(recipientList?.patchPath).toBe('allow-tenant-recipient-list')
    expect(
      read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-recipient-list.patch.ts')
    ).toContain('allowTenantRecipientList')
  })

  it('RISK: /me load failure must not hide Recipient list (composable catch keeps default ON)', () => {
    const composable = read('app/composables/useDefaultCampaignSender.ts')
    expect(composable).toMatch(
      /allowTenantTemplateCategories\.value = true[\s\S]*?allowTenantRecipientList\.value = true/
    )
  })

  it('RISK: page hide flag is independent of LO recipient lists flag', () => {
    const empty = emptyTenantFeaturePermissionState()
    expect(empty.allowTenantRecipientList).toBe(true)
    expect(empty.allowTenantLoRecipientLists).toBe(false)
  })
})
