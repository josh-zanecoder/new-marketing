import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { toTenantAdminRow } from '../server/utils/registry/tenantAdminRow'
import {
  emptyTenantFeaturePermissionState,
  tenantFeaturePermissionStateFrom,
  TENANT_FEATURE_PERMISSIONS
} from './tenantFeaturePermissions'
import { parseAllowTenantContacts } from './allowTenantContacts'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('Contacts hide/show — high-risk safety checks', () => {
  it('RISK: existing tenants with no registry field must keep Contacts ON', () => {
    expect(parseAllowTenantContacts(undefined)).toBe(true)
    expect(parseAllowTenantContacts(null)).toBe(true)
    expect(emptyTenantFeaturePermissionState().allowTenantContacts).toBe(true)
    expect(tenantFeaturePermissionStateFrom(null).allowTenantContacts).toBe(true)
    expect(tenantFeaturePermissionStateFrom({}).allowTenantContacts).toBe(true)

    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z'
    })
    expect(row?.allowTenantContacts).toBe(true)
  })

  it('RISK: explicit false turns Contacts OFF in parse, admin row, and permissions draft', () => {
    expect(parseAllowTenantContacts(false)).toBe(false)
    const row = toTenantAdminRow({
      name: 'Acme',
      dbName: 'acme_db',
      createdAt: '2026-01-01T00:00:00.000Z',
      allowTenantContacts: false
    })
    expect(row?.allowTenantContacts).toBe(false)
    expect(tenantFeaturePermissionStateFrom({ allowTenantContacts: false }).allowTenantContacts).toBe(false)
  })

  it('RISK: sidebar must not wait on tenantFlagsLoaded (that flash-hides Contacts for everyone)', () => {
    const layout = read('app/layouts/default.vue')
    const contactsBlock = layout.slice(
      layout.indexOf('item.requiresTenantContacts'),
      layout.indexOf('item.requiresTenantBeefree')
    )
    expect(contactsBlock).toContain('return allowTenantContacts.value !== false')
    expect(contactsBlock).not.toMatch(/return\s+tenantFlagsLoaded/)
  })

  it('RISK: page redirects only after flags load say OFF (no redirect while still loading)', () => {
    const page = read('app/pages/tenant/contacts/index.vue')
    expect(page).toMatch(/if \(!loaded\) return/)
    expect(page).toMatch(/allowed === false/)
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('allowTenantContacts.value !== false')
    expect(page).not.toMatch(/canUseContacts = computed\(\s*\(\) => contactsFlagLoaded/)
  })

  it('RISK: shared contact APIs are not gated (Campaigns / Recipient lists keep working)', () => {
    expect(read('server/api/v1/tenant/contacts/index.get.ts')).not.toContain('allowTenantContacts')
    expect(read('server/api/v1/tenant/contacts/index.post.ts')).not.toContain('requireTenantContacts')
    expect(read('server/api/v1/tenant/contacts/[id].patch.ts')).not.toContain('allowTenantContacts')
  })

  it('RISK: Contacts page uses a single useDefaultCampaignSender() (no duplicate crash)', () => {
    const matches = read('app/pages/tenant/contacts/index.vue').match(/useDefaultCampaignSender\(\)/g) ?? []
    expect(matches.length).toBe(1)
  })

  it('RISK: Permissions panel can PATCH Contacts via catalog patchPath', () => {
    const contacts = TENANT_FEATURE_PERMISSIONS.find((p) => p.key === 'allowTenantContacts')
    expect(contacts?.patchPath).toBe('allow-tenant-contacts')
    expect(read('server/api/v1/admin/tenants/db/[dbName]/allow-tenant-contacts.patch.ts')).toContain(
      'allowTenantContacts'
    )
  })

  it('RISK: /me load failure must not hide Contacts (composable catch keeps default ON)', () => {
    const composable = read('app/composables/useDefaultCampaignSender.ts')
    expect(composable).toMatch(
      /allowTenantCampaigns\.value = true[\s\S]*?allowTenantContacts\.value = true/
    )
  })

  it('RISK: page hide flag is independent of Add contact types flag', () => {
    const empty = emptyTenantFeaturePermissionState()
    expect(empty.allowTenantContacts).toBe(true)
    expect(empty.allowTenantAddContactType).toBe(false)
  })
})
