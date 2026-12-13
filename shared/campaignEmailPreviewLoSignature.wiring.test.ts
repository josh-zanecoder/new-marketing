import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = process.cwd()

function read(rel: string) {
  return readFileSync(join(root, rel), 'utf8')
}

describe('campaign LO signature preview wiring', () => {
  it('full preview loads live signature config and passes the permission gate', () => {
    const src = read('app/composables/useCampaignListFullPreview.ts')
    expect(src).toContain('useCampaignLoEmailSignaturePreview')
    expect(src).toContain('ensureLoEmailSignatureConfig')
    expect(src).toContain('buildCampaignListFullPreviewContent')
    expect(src).toContain('loSignaturePreview.enabled.value')
  })

  it('campaign detail + design previews decorate HTML through the permission gate', () => {
    const detail = read('app/pages/tenant/campaigns/[id].vue')
    expect(detail).toContain('useCampaignLoEmailSignaturePreview')
    expect(detail).toContain('decoratePreviewHtml')

    const design = read('app/composables/useCampaignDesignPreview.ts')
    expect(design).toContain('useCampaignLoEmailSignaturePreview')
    expect(design).toContain('decoratePreviewHtml')
  })

  it('tenant API exposes lo-email-signature config for previews', () => {
    const api = read('app/composables/useTenantMarketingApi.ts')
    expect(api).toContain('fetchLoEmailSignatureConfig')
    expect(api).toContain('/api/v1/tenant/lo-email-signature')
  })

  it('preview helper refuses to append when permission is off', () => {
    const helper = read('shared/campaignEmailPreviewLoSignature.ts')
    expect(helper).toContain('enabled !== true')
    expect(helper).toContain('applyLoEmailSignatureToCampaignPreviewHtml')
  })
})
