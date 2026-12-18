import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveTenantAiFlyerBrandGuidelines } from '../saveTenantAiFlyerBrandGuidelines'

const updateOne = vi.fn()
const findOne = vi.fn()

vi.mock('@server/lib/mongoose', () => ({
  getRegistryConnection: async () => ({
    collection: () => ({ updateOne, findOne })
  })
}))

const STORED_FOOTER = {
  dataUrl: 'data:image/png;base64,AAAA',
  fileName: 'stored-footer.png',
  mime: 'image/png'
}
const NEW_FOOTER = {
  dataUrl: 'data:image/png;base64,BBBB',
  fileName: 'new-footer.png',
  mime: 'image/png'
}

describe('saveTenantAiFlyerBrandGuidelines', () => {
  beforeEach(() => {
    updateOne.mockReset()
    findOne.mockReset()
    findOne.mockResolvedValue(null)
  })

  it('sets only aiFlyerBrandGuidelines and ignores provider / model / key', async () => {
    const saved = await saveTenantAiFlyerBrandGuidelines('tenant_a', {
      brandName: 'Acme Lending',
      fonts: ['Lexend'],
      provider: 'openai',
      model: 'gpt-image-1',
      apiKey: 'sk-should-not-save'
    })

    expect(saved.brandName).toBe('Acme Lending')
    expect(updateOne).toHaveBeenCalledTimes(1)
    const [filter, update] = updateOne.mock.calls[0]!
    expect(filter).toEqual({ dbName: 'tenant_a' })
    expect(Object.keys(update.$set)).toEqual(['aiFlyerBrandGuidelines'])
    expect(JSON.stringify(update)).not.toMatch(/apiKey|sk-should-not-save|gpt-image-1|"provider"/)
  })

  it('unsets the brand guidelines when the tenant clears everything', async () => {
    await saveTenantAiFlyerBrandGuidelines('tenant_a', {})
    const [, update] = updateOne.mock.calls[0]!
    expect(update).toEqual({ $unset: { aiFlyerBrandGuidelines: '' } })
  })

  it('ignores footer changes while the compliance-assets flag is off', async () => {
    findOne.mockResolvedValue({
      allowTenantAiFlyerComplianceAssets: false,
      aiFlyerBrandGuidelines: { brandName: 'Acme', footer: STORED_FOOTER }
    })
    const replaced = await saveTenantAiFlyerBrandGuidelines('tenant_a', {
      brandName: 'Acme',
      footer: NEW_FOOTER
    })
    expect(replaced.footer?.fileName).toBe('stored-footer.png')

    const cleared = await saveTenantAiFlyerBrandGuidelines('tenant_a', { brandName: 'Acme' })
    expect(cleared.footer?.fileName).toBe('stored-footer.png')

    findOne.mockResolvedValue({ allowTenantAiFlyerComplianceAssets: false })
    const added = await saveTenantAiFlyerBrandGuidelines('tenant_a', {
      brandName: 'Acme',
      footer: NEW_FOOTER
    })
    expect(added.footer).toBeNull()
  })

  it('saves footer changes when the compliance-assets flag is on', async () => {
    findOne.mockResolvedValue({
      allowTenantAiFlyerComplianceAssets: true,
      aiFlyerBrandGuidelines: { brandName: 'Acme', footer: STORED_FOOTER }
    })
    const saved = await saveTenantAiFlyerBrandGuidelines('tenant_a', {
      brandName: 'Acme',
      footer: NEW_FOOTER
    })
    expect(saved.footer?.fileName).toBe('new-footer.png')
  })
})
