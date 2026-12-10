import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../../..')
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')

describe('tenant AI flyer brand override wiring', () => {
  it('guards tenant endpoints with the brand override flag + ai-config permission', () => {
    const guard = read('server/utils/aiFlyer/requireTenantAiFlyerBrandOverride.ts')
    expect(guard).toContain('requireTenantAiFlyers(event)')
    expect(guard).toContain('parseAllowTenantAiFlyerBrandOverride')
    expect(guard).toContain('MARKETING_FLYERS_AI_CONFIG_PERMISSION')

    for (const path of [
      'server/api/v1/tenant/flyers/ai-brand.get.ts',
      'server/api/v1/tenant/flyers/ai-brand.patch.ts'
    ]) {
      expect(read(path)).toContain('requireTenantAiFlyerBrandOverride(event)')
    }
  })

  it('never exposes or writes provider, model, or API key from tenant endpoints', () => {
    for (const path of [
      'server/api/v1/tenant/flyers/ai-brand.get.ts',
      'server/api/v1/tenant/flyers/ai-brand.patch.ts',
      'server/utils/aiFlyer/saveTenantAiFlyerBrandGuidelines.ts',
      'app/composables/useAiFlyerBrandApi.ts'
    ]) {
      const code = read(path).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
      expect(code, path).not.toMatch(/aiFlyerProvider|aiFlyerModel|aiFlyerApiKey|apiKey/)
    }
  })

  it('reuses the shared brand fields in the superadmin panel and tenant modal', () => {
    expect(read('app/components/admin/TenantAiFlyerConfigPanel.vue')).toContain(
      'AdminAiFlyerBrandGuidelinesFields'
    )
    expect(read('app/components/tenant/AiFlyerBrandSettingsModal.vue')).toContain(
      'AdminAiFlyerBrandGuidelinesFields'
    )
  })

  it('shows the settings icon in Create with AI only when allowed', () => {
    const page = read('app/pages/tenant/flyers/index.vue')
    expect(page).toContain('allowTenantAiFlyerBrandOverride.value === true')
    expect(page).toContain('canConfigureAiFlyers.value')
    expect(page).toContain(':can-configure-brand="canConfigureAiFlyerBrand"')
    expect(read('app/components/tenant/CreateAiFlyerModal.vue')).toContain(
      'AI_FLYER_BRAND_OVERRIDE_HINT'
    )
  })
})
