import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../../..')
const read = (path: string) => readFileSync(resolve(root, path), 'utf8')

describe('AI flyer compliance logo/footer feature wiring', () => {
  it('stamps the exact logo + footer after generate on create and revise', () => {
    for (const path of [
      'server/api/v1/tenant/flyers/ai-create.post.ts',
      'server/api/v1/tenant/flyers/[id]/ai-revise.post.ts'
    ]) {
      const code = read(path)
      expect(code).toContain('resolveAiFlyerComplianceStampPlan')
      expect(code).toContain('allowComplianceAssets: registryDoc.allowTenantAiFlyerComplianceAssets')
      expect(code).toContain('reservedZones: stampPlan.reservedZones')
      expect(code).toContain('...stampPlan.brandAssetRefs')
      const finalizeAt = code.indexOf('generated = stampPlan.finalize(generated)')
      expect(finalizeAt).toBeGreaterThan(code.indexOf('await generateAiFlyerImage('))
      expect(finalizeAt).toBeLessThan(code.indexOf('uploadFlyerDataUrlToGcs({'))
    }
  })

  it('only saves footer changes when the compliance-assets flag is on (tenant + superadmin)', () => {
    expect(read('server/utils/aiFlyer/saveTenantAiFlyerBrandGuidelines.ts')).toContain(
      'gateAiFlyerComplianceFooter('
    )
    const adminPatch = read('server/api/v1/admin/tenants/db/[dbName]/ai-flyer-config.patch.ts')
    expect(adminPatch).toContain('gateAiFlyerComplianceFooter(')
    expect(adminPatch).toContain('existing.allowTenantAiFlyerComplianceAssets')
  })

  it('flag off keeps the original prompt wording', () => {
    for (const path of [
      'shared/utils/buildAiFlyerGeneratePrompt.ts',
      'shared/utils/buildAiFlyerRevisePrompt.ts'
    ]) {
      expect(read(path)).toContain(
        ": 'Do not invent logos or claims that are not in the brand or compliance text.'"
      )
    }
  })

  it('shows footer fields only when the compliance-assets flag is on', () => {
    expect(read('app/components/admin/AiFlyerBrandGuidelinesFields.vue')).toContain(
      'showComplianceAssets'
    )
    expect(read('app/components/admin/AiFlyerBrandGuidelinesFields.vue')).toContain(
      '<AdminAiFlyerComplianceFooterFields\n      v-if="showComplianceAssets"'
    )
    expect(read('app/components/admin/TenantAiFlyerConfigPanel.vue')).toContain(
      'show-compliance-assets'
    )
    expect(read('app/components/tenant/AiFlyerBrandSettingsModal.vue')).toContain(
      'show-compliance-assets'
    )
    expect(read('app/pages/tenant/flyers/index.vue')).toContain(
      'allowTenantAiFlyerComplianceAssets'
    )
  })

  it('stores footer on brand guidelines parse/save draft', () => {
    expect(read('shared/utils/parseAiFlyerBrandGuidelines.ts')).toContain('footer:')
    expect(read('app/composables/useAiFlyerBrandGuidelinesForm.ts')).toContain('footer')
    const form = read('app/composables/useAiFlyerBrandGuidelinesForm.ts')
    expect(form).toContain('pickFooterImageFile')
    expect(form).toContain(
      'footer: { image: footerImage.value, label: footerLabel.value, nmls: footerNmls.value }'
    )
  })

  it('admin preview and server stamp share one footer row layout', () => {
    for (const path of [
      'app/components/admin/AiFlyerComplianceFooterFields.vue',
      'server/utils/aiFlyer/stampAiFlyerComplianceAssets.ts'
    ]) {
      const code = read(path)
      expect(code).toContain('layoutAiFlyerComplianceFooterRow')
      expect(code).toContain('aiFlyerComplianceFooterRowSvg(')
    }
  })
})
