import { describe, expect, it } from 'vitest'
import { AI_FLYER_OPENAI_BASE_URL_INVALID_MESSAGE } from '~~/shared/constants/aiFlyerOpenAiBaseUrl'
import { aiFlyerOpenAiBaseUrlUpdate } from '../aiFlyerOpenAiBaseUrlUpdate'

describe('aiFlyerOpenAiBaseUrlUpdate', () => {
  it('stores a regional base URL', () => {
    expect(aiFlyerOpenAiBaseUrlUpdate('https://us.api.openai.com/v1/')).toEqual({
      set: 'https://us.api.openai.com/v1'
    })
  })

  it('clears for blank, null, or the global default', () => {
    expect(aiFlyerOpenAiBaseUrlUpdate('')).toEqual({ unset: true })
    expect(aiFlyerOpenAiBaseUrlUpdate(null)).toEqual({ unset: true })
    expect(aiFlyerOpenAiBaseUrlUpdate('https://api.openai.com/v1')).toEqual({ unset: true })
  })

  it('rejects non-OpenAI or non-https URLs with 400', () => {
    expect(() => aiFlyerOpenAiBaseUrlUpdate('https://evil.com/v1')).toThrowError(
      AI_FLYER_OPENAI_BASE_URL_INVALID_MESSAGE
    )
  })
})
