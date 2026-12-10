import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { marketingSidebarNavItems } from '../app/constants/marketingSidebarNav'

const root = resolve(__dirname, '..')
const read = (rel: string) => readFileSync(resolve(root, rel), 'utf8')

const APPROVALS_ROUTE = '/tenant/email-templates/approvals'

/** Nuxt file-based route -> page file (`/a/b` -> `app/pages/a/b.vue` or `app/pages/a/b/index.vue`). */
function pageFileFor(route: string): string | null {
  const base = `app/pages${route}`
  for (const candidate of [`${base}.vue`, `${base}/index.vue`]) {
    if (existsSync(resolve(root, candidate))) return candidate
  }
  return null
}

const layout = read('app/layouts/default.vue')
const approvalsItem = marketingSidebarNavItems.find((item) => item.to === APPROVALS_ROUTE)

describe('Template approvals: sidebar entry, icon and page all exist', () => {
  it('has a sidebar entry with a label', () => {
    expect(approvalsItem).toBeDefined()
    expect(approvalsItem?.label).toBe('Template approvals')
  })

  it('has an icon path, and it is a real SVG path that is unique in the sidebar', () => {
    const icon = approvalsItem!.iconPath
    expect(icon.trim().length).toBeGreaterThan(10)
    expect(icon).toMatch(/^M[MmLlHhVvCcSsQqTtAaZz0-9\s.,-]+$/)
    const sameIcon = marketingSidebarNavItems.filter((item) => item.iconPath === icon)
    expect(sameIcon.map((item) => item.label)).toEqual(['Template approvals'])
  })

  it('has a page file for its route', () => {
    expect(pageFileFor(APPROVALS_ROUTE)).toBe('app/pages/tenant/email-templates/approvals.vue')
  })

  it('has the API route the page loads from, and the composable calls that same path', () => {
    expect(existsSync(resolve(root, 'server/api/v1/tenant/email-templates/approvals.get.ts'))).toBe(true)
    expect(read('app/composables/useTenantMarketingApi.ts')).toContain("'/api/v1/tenant/email-templates/approvals'")
  })
})

describe('Every sidebar item has an icon and a page (no missing icon or page anywhere)', () => {
  it.each(marketingSidebarNavItems.map((item) => [item.label, item] as const))(
    '%s',
    (_label, item) => {
      expect(item.iconPath.trim().length, `${item.label} icon`).toBeGreaterThan(10)
      expect(pageFileFor(item.to), `${item.label} page for ${item.to}`).not.toBeNull()
    },
  )

  it('no two items share a route or an icon', () => {
    const routes = marketingSidebarNavItems.map((item) => item.to)
    const icons = marketingSidebarNavItems.map((item) => item.iconPath)
    expect(new Set(routes).size).toBe(routes.length)
    expect(new Set(icons).size).toBe(icons.length)
  })
})

describe('Every link to the approvals page points at a page that exists', () => {
  const linkingFiles = [
    'app/pages/tenant/email-templates/index.vue',
    'app/pages/tenant/email-templates/add.vue',
    'app/pages/tenant/campaigns/add.vue',
    'app/pages/tenant/campaigns/edit/[id].vue',
    'app/constants/marketingSidebarNav.ts',
  ]

  it.each(linkingFiles)('%s links to the approvals route', (file) => {
    expect(read(file)).toContain(APPROVALS_ROUTE)
  })

  it('only the approvals route is linked (no typo variants like /approval or /templates/approvals)', () => {
    const typoPattern = /["'`]\/tenant\/(?:email-templates\/approval(?!s["'`])|email-template\/approvals|templates\/approvals)/
    for (const file of linkingFiles) {
      expect(read(file), file).not.toMatch(typoPattern)
    }
  })
})

describe('Template approvals: same access rule in sidebar, page, in-app link and API', () => {
  it('the nav item requires the approval flag and an approver', () => {
    expect(approvalsItem?.requiresTenantTemplateApproval).toBe(true)
    expect(approvalsItem?.requiresTemplateApprover).toBe(true)
  })

  it('the sidebar filter applies both rules', () => {
    expect(layout).toMatch(/item\.requiresTenantTemplateApproval[\s\S]{0,200}allowTenantTemplateApproval\.value === true/)
    expect(layout).toMatch(/item\.requiresTemplateApprover[\s\S]{0,200}canSelectAnyLoanOfficer\.value/)
  })

  it('the page applies the same two rules and explains itself when blocked', () => {
    const page = read('app/pages/tenant/email-templates/approvals.vue')
    expect(page).toMatch(/allowTenantTemplateApproval\.value === true\s*&&\s*canSelectAnyLoanOfficer\.value === true/)
    expect(page).toContain('v-if="tenantFlagsLoaded && !canAccess"')
  })

  it('the "Approvals" button on Email templates applies the same two rules', () => {
    expect(read('app/composables/useEmailTemplatesPage.ts')).toMatch(
      /showApprovalsLink = computed\(\s*\(\) => approvalUiEnabled\.value && canSelectAnyLoanOfficer\.value === true/,
    )
  })

  it('the API refuses non-approvers and tenants with approvals off', () => {
    expect(read('server/api/v1/tenant/email-templates/approvals.get.ts')).toContain('requireEmailTemplateApprover(event)')
    const guard = read('server/utils/emailTemplate/emailTemplateApproval.ts')
    expect(guard).toContain('Template approval is disabled for this tenant')
    expect(guard).toContain('Only Operations Manager or Marketing can approve templates')
  })
})

describe('Template approvals icon shows when the sidebar is expanded AND collapsed', () => {
  // The nav link markup between the NuxtLink open/close tags.
  const link = layout.slice(layout.indexOf('v-for="item in visibleSidebarNavItems"'), layout.indexOf('</NuxtLink>'))

  // `v-else` is an attribute of the second <svg>, so split at that tag's opening.
  const elseSvgStart = link.lastIndexOf('<svg', link.indexOf('v-else'))

  it('collapsed: the approvals icon (inside its badge wrapper) draws item.iconPath', () => {
    const compactBranch = link.slice(
      link.indexOf('v-if="sidebarCompact && sidebarNavShowsBadge(item.to)"'),
      elseSvgStart,
    )
    expect(compactBranch).toContain('<svg')
    expect(compactBranch).toContain(':d="item.iconPath"')
  })

  it('expanded and every other item: a normal icon draws item.iconPath', () => {
    const elseBranch = link.slice(elseSvgStart)
    expect(elseBranch.startsWith('<svg')).toBe(true)
    expect(elseBranch).toContain(':d="item.iconPath"')
  })

  it('collapsed mode hides only the text label, never the icon wrapper', () => {
    expect(layout).toContain('[&>.nav-item-label]:sr-only')
    expect(layout).not.toContain('[&>span]:sr-only')
    expect(layout).toMatch(/<span class="nav-item-label[^"]*">\{\{ item\.label \}\}<\/span>/)
  })

  it('the pending-count badge exists in both modes', () => {
    expect(link).toMatch(/v-if="sidebarNavShowsBadge\(item\.to\)"/)
    expect(link).toMatch(/v-if="!sidebarCompact && sidebarNavShowsBadge\(item\.to\)"/)
    expect(layout).toMatch(/to === APPROVALS_NAV_TO && showApprovalsBadge\.value/)
  })

  it('collapsed links keep the label as a hover tooltip', () => {
    expect(link).toContain(':title="sidebarCompact ? item.label : undefined"')
  })
})
