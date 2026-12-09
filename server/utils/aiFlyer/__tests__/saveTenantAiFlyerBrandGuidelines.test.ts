import { beforeEach, describe, expect, it, vi } from 'vitest'

const updateOne = vi.fn()

vi.mock('@server/lib/mongoose', () => ({
  getRegistryConnection: async () => ({
    collection: () => ({ updateOne })
  })
}))

import { saveTenantAiFlyerBrandGuidelines } from '../saveTenantAiFlyerBrandGuidelines'

describe('saveTenantAiFlyerBrandGuidelines', () => {
  beforeEach(() => {
    updateOne.mockReset()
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
})
