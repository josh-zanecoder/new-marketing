import { describe, expect, it } from 'vitest'
import { normalizeAiFlyerOpenAiBaseUrl } from '../aiFlyerOpenAiBaseUrl'
import {
  AI_FLYER_OPENAI_ENDPOINT_PRESETS,
  aiFlyerOpenAiEndpointOptionLabel,
  findAiFlyerOpenAiEndpointPreset
} from '../aiFlyerOpenAiEndpointPresets'

describe('aiFlyerOpenAiEndpointPresets', () => {
  it('lists global plus every OpenAI data-residency region', () => {
    expect(AI_FLYER_OPENAI_ENDPOINT_PRESETS.map((p) => p.id)).toEqual([
      'global', 'us', 'eu', 'au', 'jp', 'in', 'ae', 'ca', 'sg', 'kr', 'gb'
    ])
  })

  it('only offers URLs the server accepts', () => {
    for (const preset of AI_FLYER_OPENAI_ENDPOINT_PRESETS) {
      expect(normalizeAiFlyerOpenAiBaseUrl(preset.baseUrl)).toBe(preset.baseUrl)
    }
  })

  it('flags storage-only regions', () => {
    const storageOnly = AI_FLYER_OPENAI_ENDPOINT_PRESETS.filter((p) => !p.regionalProcessing).map((p) => p.id)
    expect(storageOnly).toEqual(['ca', 'sg', 'kr', 'gb'])
  })

  it('matches a typed URL to its region', () => {
    expect(findAiFlyerOpenAiEndpointPreset(' https://US.api.openai.com/v1/ ')?.id).toBe('us')
    expect(findAiFlyerOpenAiEndpointPreset('https://api.openai.com/v2')).toBeNull()
    expect(aiFlyerOpenAiEndpointOptionLabel(AI_FLYER_OPENAI_ENDPOINT_PRESETS[1]!)).toBe(
      'United States — us.api.openai.com'
    )
  })
})
