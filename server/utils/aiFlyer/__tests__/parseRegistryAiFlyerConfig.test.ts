import { describe, expect, it } from 'vitest'
import { AI_FLYER_SECRET_STORAGE_PREFIX } from '~~/shared/constants/aiFlyerKms'
import { parseRegistryAiFlyerConfig } from '../parseRegistryAiFlyerConfig'

describe('parseRegistryAiFlyerConfig', () => {
  it('reads allow flag, provider, brand guidelines, and configured ciphertext', () => {
    const result = parseRegistryAiFlyerConfig({
      allowTenantAiFlyers: true,
      aiFlyerProvider: 'openai',
      aiFlyerModel: 'gpt-image-2.6-sunburst',
      aiFlyerOpenAiBaseUrl: 'https://us.api.openai.com/v1/',
      aiFlyerApiKeyCiphertext: `${AI_FLYER_SECRET_STORAGE_PREFIX}abc`,
      aiFlyerApiKeyPrefix: 'sk-a…xyz1',
      aiFlyerBrandGuidelines: {
        fonts: ['Lexend'],
        colors: { primary: ['#BE1E2D'], secondary: [] },
        colorNotes: '',
        complianceWording: 'Required text',
        referenceFlyerIds: []
      }
    })
    expect(result.allowTenantAiFlyers).toBe(true)
    expect(result.aiFlyerProvider).toBe('openai')
    expect(result.aiFlyerModel).toBe('gpt-image-2.6-sunburst')
    expect(result.aiFlyerOpenAiBaseUrl).toBe('https://us.api.openai.com/v1')
    expect(result.aiFlyerApiKeyConfigured).toBe(true)
    expect(result.aiFlyerApiKeyPrefix).toBe('sk-a…xyz1')
    expect(result.aiFlyerBrandGuidelines.fonts).toEqual(['Lexend'])
    expect(result.aiFlyerBrandGuidelinesConfigured).toBe(true)
  })

  it('defaults safely when missing', () => {
    const result = parseRegistryAiFlyerConfig({})
    expect(result.allowTenantAiFlyers).toBe(false)
    expect(result.aiFlyerProvider).toBeNull()
    expect(result.aiFlyerModel).toBeNull()
    expect(result.aiFlyerOpenAiBaseUrl).toBe('https://api.openai.com/v1')
    expect(result.aiFlyerApiKeyConfigured).toBe(false)
    expect(result.aiFlyerApiKeyPrefix).toBeNull()
    expect(result.aiFlyerBrandGuidelines.fonts).toEqual([])
    expect(result.aiFlyerBrandGuidelinesConfigured).toBe(false)
  })

  it('ignores plaintext-looking ciphertext without envelope prefix', () => {
    const result = parseRegistryAiFlyerConfig({
      aiFlyerApiKeyCiphertext: 'sk-plaintext',
      aiFlyerApiKeyPrefix: 'sk-p…text'
    })
    expect(result.aiFlyerApiKeyConfigured).toBe(false)
    expect(result.aiFlyerApiKeyPrefix).toBeNull()
  })
})
