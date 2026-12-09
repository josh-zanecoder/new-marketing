import { describe, expect, it } from 'vitest'
import {
  isAiFlyerOpenAiBaseUrlInputValid,
  savedAiFlyerOpenAiBaseUrl
} from '../aiFlyerOpenAiBaseUrlInput'

describe('aiFlyerOpenAiBaseUrlInput', () => {
  it('starts the field with the saved URL or the prefilled default', () => {
    expect(savedAiFlyerOpenAiBaseUrl(null)).toBe('https://api.openai.com/v1')
    expect(savedAiFlyerOpenAiBaseUrl('https://us.api.openai.com/v1')).toBe(
      'https://us.api.openai.com/v1'
    )
  })

  it('validates the typed URL (blank falls back to default)', () => {
    expect(isAiFlyerOpenAiBaseUrlInputValid('')).toBe(true)
    expect(isAiFlyerOpenAiBaseUrlInputValid('https://us.api.openai.com/v1')).toBe(true)
    expect(isAiFlyerOpenAiBaseUrlInputValid('https://example.com/v1')).toBe(false)
  })
})
