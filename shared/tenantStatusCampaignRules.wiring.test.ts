import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

describe('tenant status-based campaign triggers (permission path)', () => {
  it('sidebar item is gated by the tenant flag', () => {
    const nav = read('app/constants/marketingSidebarNav.ts')
    expect(nav).toContain("to: '/tenant/status-rules'")
    expect(nav).toContain('requiresTenantStatusCampaignRules: true')

    const layout = read('app/layouts/default.vue')
    expect(layout).toContain('allowTenantStatusCampaignRules')
    expect(layout).toContain('requiresTenantStatusCampaignRules')
  })

  it('the flag is exposed to the tenant app and the admin tenant list', () => {
    expect(read('server/tenant/tenant-me.ts')).toContain('allowTenantStatusCampaignRules')
    expect(read('server/utils/registry/tenantAdminRow.ts')).toContain('allowTenantStatusCampaignRules')
    expect(read('app/composables/useDefaultCampaignSender.ts')).toContain('allowTenantStatusCampaignRules')
  })

  it('superadmin PATCH is admin-only, boolean-only and clears the cache', () => {
    const patch = read(
      'server/api/v1/admin/tenants/db/[dbName]/allow-tenant-status-campaign-rules.patch.ts'
    )
    expect(patch).toContain('isAdminAuthContext')
    expect(patch).toContain("typeof body?.allowTenantStatusCampaignRules !== 'boolean'")
    expect(patch).toContain('invalidateStatusCampaignRulesFeatureCache')
  })
})
