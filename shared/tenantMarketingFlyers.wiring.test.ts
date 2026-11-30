import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '..')

describe('tenant Marketing Flyers (Marketing Flyers flag path)', () => {
  it('sidebar Marketing Flyers item requires the tenant Marketing Flyers flag', () => {
    const nav = readFileSync(resolve(root, 'app/constants/marketingSidebarNav.ts'), 'utf8')
    expect(nav).toContain("to: '/tenant/flyers'")
    expect(nav).toContain("label: 'Marketing Flyers'")
    expect(nav).toContain('requiresTenantMarketingFlyers: true')

    const layout = readFileSync(resolve(root, 'app/layouts/default.vue'), 'utf8')
    expect(layout).toContain('visibleSidebarNavItems')
    expect(layout).toContain('allowTenantMarketingFlyers')
    expect(layout).toContain('requiresTenantMarketingFlyers')
  })

  it('tenant flyer APIs are Marketing Flyers flag gated', () => {
    const endpoints = [
      'server/api/v1/tenant/flyers/index.get.ts',
      'server/api/v1/tenant/flyers/index.post.ts',
      'server/api/v1/tenant/flyers/[id].delete.ts',
      'server/api/v1/tenant/flyers/[id]/file.get.ts'
    ]
    for (const rel of endpoints) {
      const src = readFileSync(resolve(root, rel), 'utf8')
      expect(src, rel).toContain('requireTenantMarketingFlyers')
    }
  })

  it('Marketing Flyers page gates rendering and redirects when flag is off', () => {
    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain('allowTenantMarketingFlyers')
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('v-if="canUseMarketingFlyers"')
  })
})
