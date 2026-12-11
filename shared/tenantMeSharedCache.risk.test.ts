import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { marketingSidebarNavItems } from '../app/constants/marketingSidebarNav'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

/** Sidebar routes that gate on tenant /me flags and have a matching page redirect. */
const SIDEBAR_FLAG_PAGES: Array<{
  to: string
  page: string
  flag: string
  /** Default-ON: page may redirect on `=== false`; default-OFF waits for loaded && true. */
  defaultOn?: boolean
}> = [
  { to: '/tenant/contacts', page: 'app/pages/tenant/contacts/index.vue', flag: 'allowTenantContacts', defaultOn: true },
  {
    to: '/tenant/recipient-list',
    page: 'app/pages/tenant/recipient-list/index.vue',
    flag: 'allowTenantRecipientList',
    defaultOn: true
  },
  {
    to: '/tenant/email-templates',
    page: 'app/pages/tenant/email-templates/index.vue',
    flag: 'allowTenantEmailTemplates',
    defaultOn: true
  },
  {
    to: '/tenant/email-templates/categories',
    page: 'app/pages/tenant/email-templates/categories.vue',
    flag: 'allowTenantTemplateCategories',
    defaultOn: true
  },
  {
    to: '/tenant/campaigns',
    page: 'app/pages/tenant/campaigns/index.vue',
    flag: 'allowTenantCampaigns',
    defaultOn: true
  },
  {
    to: '/tenant/custom-marketing',
    page: 'app/pages/tenant/custom-marketing/index.vue',
    flag: 'allowTenantCustomMarketing',
    defaultOn: true
  },
  {
    to: '/tenant/tracking',
    page: 'app/pages/tenant/tracking/index.vue',
    flag: 'allowTenantTracking',
    defaultOn: true
  },
  {
    to: '/tenant/analytics',
    page: 'app/pages/tenant/analytics/index.vue',
    flag: 'allowTenantAnalytics',
    defaultOn: true
  },
  { to: '/tenant/images', page: 'app/pages/tenant/images/index.vue', flag: 'allowTenantImages' },
  {
    to: '/tenant/status-rules',
    page: 'app/pages/tenant/status-rules/index.vue',
    flag: 'allowTenantStatusCampaignRules'
  },
  {
    to: '/tenant/flyers',
    page: 'app/pages/tenant/flyers/index.vue',
    flag: 'allowTenantMarketingFlyers'
  }
]

describe('RISK: tenant /me shared cache (no per-page stampede / false redirects)', () => {
  it('useDefaultCampaignSender shares flags via useState and dedupes in-flight loads', () => {
    const src = read('app/composables/useDefaultCampaignSender.ts')
    expect(src).toContain("useState('nmk-tenant-me-loaded'")
    expect(src).toContain('tenantMeLoadInFlight')
    expect(src).toContain('loadSucceeded')
    expect(src).toContain('loaded.value && loadSucceeded.value')
    expect(src).toContain('if (!force && loadSucceeded.value) return')
    expect(src).toMatch(/async function loadDefaultCampaignSender\(options\?: \{ force\?: boolean \}/)
    expect(src).not.toMatch(/const loaded = ref\(false\)/)
    // Failed loads must not cache-hit forever (Images/Approvals false redirects).
    expect(src).not.toMatch(/else if \(!force && loaded\.value\) \{\s*return/)
  })

  it('layout refreshes /auth/me once on mount (no per-route stampede)', () => {
    const layout = read('app/layouts/default.vue')
    expect(layout).toContain("refresh({ dedupe: \"defer\" })")
    expect(layout).not.toContain("refresh({ dedupe: \"cancel\" })")
    expect(layout).not.toContain('scheduleRefreshMe')
    expect(layout).not.toMatch(/route\.fullPath[\s\S]*?refreshMe/)
    expect(layout).toMatch(/onMounted\([\s\S]*?void refreshMe\(\)/)
  })

  it('Images redirects only after a successful tenant /me apply (not failed-cache defaults)', () => {
    const page = read('app/pages/tenant/images/index.vue')
    expect(page).toContain('loadSucceeded')
    expect(page).toContain('imagesLoadSucceeded')
    expect(page).toMatch(/imagesLoadSucceeded\.value && !allowTenantImages\.value/)
    expect(page).toContain("router.replace('/tenant/dashboard')")
  })

  it('CRM embed plugin prefers data-marketing-path and does not intercept same-origin left-clicks', () => {
    const plugin = read('app/plugins/crm-embed-new-tab.client.ts')
    expect(plugin).toContain('data-marketing-path')
    expect(plugin).toContain('hrefIsRewrittenToCrm')
    expect(plugin).toContain('Same-origin tenant links')
    const layout = read('app/layouts/default.vue')
    expect(layout).toContain(':data-marketing-path="item.to"')
  })

  it('sidebar nav items cover every flag-gated page under test', () => {
    for (const row of SIDEBAR_FLAG_PAGES) {
      expect(
        marketingSidebarNavItems.some((item) => item.to === row.to),
        `missing sidebar item ${row.to}`
      ).toBe(true)
    }
  })

  it.each(SIDEBAR_FLAG_PAGES)(
    'sidebar + $to page share the same $flag gate and wait for loaded before redirect',
    ({ page, flag }) => {
      const layout = read('app/layouts/default.vue')
      const pageSrc = read(page)

      expect(layout).toContain(flag)
      expect(layout).toContain('tenantFlagsLoaded')
      expect(layout).toContain('useDefaultCampaignSender()')
      expect(layout).toContain('void loadDefaultCampaignSender()')

      expect(pageSrc).toContain('useDefaultCampaignSender()')
      expect(pageSrc).toContain('loadDefaultCampaignSender')
      expect(pageSrc).toContain(flag)
      expect(pageSrc).toContain("/tenant/dashboard")

      // Shared-cache load must finish before any dashboard bounce (no flash-redirect).
      // Prefer loadSucceeded so a failed /me (loaded=true, flags=false) does not bounce.
      const waitsOnDestructuredLoaded = pageSrc.includes('if (!loaded) return')
      const waitsOnFlagLoadedRef =
        /if\s*\(\s*[\w]*[Ff]lagLoaded\.value/.test(pageSrc) ||
        /if\s*\(\s*![\w]*[Ff]lagLoaded\.value/.test(pageSrc)
      const waitsOnLoadSucceeded =
        /loadSucceeded/.test(pageSrc) &&
        (/if\s*\(\s*![\w]*[Ll]oadSucceeded\.value/.test(pageSrc) ||
          /if\s*\(\s*!loaded\s*\|\|\s*!succeeded/.test(pageSrc) ||
          /[\w]*[Ll]oadSucceeded\.value &&/.test(pageSrc))
      expect(
        waitsOnDestructuredLoaded || waitsOnFlagLoadedRef || waitsOnLoadSucceeded
      ).toBe(true)
    }
  )

  it('Flyer approvals stays in sidebar only when flyers + AI approval + approver gates pass', () => {
    const layout = read('app/layouts/default.vue')
    const approvals = read('app/pages/tenant/flyers/approvals.vue')
    expect(layout).toContain('requiresTenantRequireAiFlyerApproval')
    expect(layout).toContain('requiresFlyerApprover')
    expect(layout).toContain('canApproveFlyers')
    expect(approvals).toContain('useFlyerApprovalsAccess')
    expect(approvals).toContain('useDefaultCampaignSender()')
    // Approvals shows empty/no-access instead of bouncing to dashboard.
    expect(approvals).not.toContain("router.replace('/tenant/dashboard')")
  })
})
