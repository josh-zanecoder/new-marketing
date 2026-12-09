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
      'server/api/v1/tenant/flyers/ai-create.post.ts',
      'server/api/v1/tenant/flyers/[id]/ai-revise.post.ts',
      'server/api/v1/tenant/flyers/[id].delete.ts',
      'server/api/v1/tenant/flyers/[id]/file.get.ts'
    ]
    for (const rel of endpoints) {
      const src = readFileSync(resolve(root, rel), 'utf8')
      expect(src, rel).toContain('requireTenantMarketingFlyers')
    }
    const aiCreate = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/ai-create.post.ts'),
      'utf8'
    )
    expect(aiCreate).toContain('requireTenantAiFlyers')
    expect(aiCreate).toContain('generateAiFlyerImage')
    expect(aiCreate).toContain('assertAiFlyerCreateContentLength')
    expect(aiCreate).toContain('consumeAiFlyerCreateRateLimit')
    expect(aiCreate).toContain('sanitizeAiFlyerProviderErrorForClient')
    expect(aiCreate).toContain('validateAiFlyerCreateInput')

    const aiRevise = readFileSync(
      resolve(root, 'server/api/v1/tenant/flyers/[id]/ai-revise.post.ts'),
      'utf8'
    )
    expect(aiRevise).toContain('requireTenantAiFlyers')
    expect(aiRevise).toContain('generateAiFlyerImage')
    expect(aiRevise).toContain('buildAiFlyerRevisePrompt')
    expect(aiRevise).toContain('FLYER_SOURCE_AI')

    const authMw = readFileSync(resolve(root, 'server/middleware/auth.ts'), 'utf8')
    expect(authMw).toContain('PUBLIC_API_PREFIXES')
    expect(authMw).not.toContain('/api/v1/tenant/flyers/ai-create')
    expect(authMw).not.toContain('ai-revise')
    expect(authMw).not.toContain('ai-flyer-config')
  })

  it('Marketing Flyers page gates rendering and redirects when flag is off', () => {
    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain('allowTenantMarketingFlyers')
    expect(page).toContain("router.replace('/tenant/dashboard')")
    expect(page).toContain('v-if="canUseMarketingFlyers"')
  })

  it('shows Create with AI when allowTenantAiFlyers is on', () => {
    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain('allowTenantAiFlyers')
    expect(page).toContain(':show-ai-create="canShowAiFlyerCreate"')
    expect(
      readFileSync(resolve(root, 'app/components/tenant/FlyersPageHeaderActions.vue'), 'utf8')
    ).toContain('AI_FLYER_CREATE_BUTTON_LABEL')
    expect(page).toContain('TenantCreateAiFlyerModal')
  })

  it('wires Revise with AI from preview into the create modal revise mode', () => {
    const page = readFileSync(resolve(root, 'app/pages/tenant/flyers/index.vue'), 'utf8')
    expect(page).toContain('openReviseModal')
    expect(page).toContain('reviseFlyer')
    expect(page).toContain('canReviseFlyer')
    expect(page).toContain('canRevisePreviewFlyer')
    expect(page).toContain('@revise="revisePreviewFlyer"')
    expect(page).toContain('is-revise-mode')
    expect(page).toContain('onRevised')

    const modal = readFileSync(
      resolve(root, 'app/components/tenant/CreateAiFlyerModal.vue'),
      'utf8'
    )
    expect(modal).toContain('AI_FLYER_REVISE_MODAL_TITLE')
    expect(modal).toContain('revisePreviewUrl')

    const preview = readFileSync(
      resolve(root, 'app/components/tenant/FlyerPreviewModal.vue'),
      'utf8'
    )
    expect(preview).toContain('AI_FLYER_REVISE_BUTTON_LABEL')
    expect(preview).toContain("revise: []")
  })

  it('keeps AI flyer provider config on its own admin tenant tab', () => {
    const page = readFileSync(resolve(root, 'app/pages/admin/tenants/[dbName].vue'), 'utf8')
    expect(page).toContain('ADMIN_TENANT_AI_FLYERS_TAB')
    expect(page).toContain('AdminTenantAiFlyerConfigPanel')
    expect(page).toContain('v-show="tab === aiFlyersTab"')
    const permissionsPanel = readFileSync(
      resolve(root, 'app/components/admin/TenantPermissionsPanel.vue'),
      'utf8'
    )
    expect(permissionsPanel).toContain('ADMIN_TENANT_AI_FLYERS_PERMISSION_REDIRECT_LABEL')
    expect(permissionsPanel).not.toContain('TenantAiFlyerConfigPanel')
  })
})


