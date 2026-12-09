import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_OPENAI_DEFAULT_BASE_URL,
  aiFlyerOpenAiImagesUrl,
  normalizeAiFlyerOpenAiBaseUrl,
  parseAiFlyerOpenAiBaseUrl
} from '../aiFlyerOpenAiBaseUrl'

describe('aiFlyerOpenAiBaseUrl', () => {
  it('prefills the global OpenAI API path', () => {
    expect(AI_FLYER_OPENAI_DEFAULT_BASE_URL).toBe('https://api.openai.com/v1')
    expect(parseAiFlyerOpenAiBaseUrl(undefined)).toBe(AI_FLYER_OPENAI_DEFAULT_BASE_URL)
  })

  it('accepts regional OpenAI hosts and trims trailing slashes', () => {
    expect(normalizeAiFlyerOpenAiBaseUrl(' https://us.api.openai.com/v1/ ')).toBe(
      'https://us.api.openai.com/v1'
    )
    expect(normalizeAiFlyerOpenAiBaseUrl('https://eu.api.openai.com/v1')).toBe(
      'https://eu.api.openai.com/v1'
    )
  })

  it('rejects anything that could leak the API key elsewhere', () => {
    for (const bad of [
      'http://us.api.openai.com/v1',
      'https://evil.com/v1',
      'https://openai.com.evil.com/v1',
      'https://user:pass@api.openai.com/v1',
      'https://api.openai.com/v1?x=1',
      'not a url',
      ''
    ]) {
      expect(normalizeAiFlyerOpenAiBaseUrl(bad)).toBeNull()
    }
    expect(parseAiFlyerOpenAiBaseUrl('https://evil.com/v1')).toBe(AI_FLYER_OPENAI_DEFAULT_BASE_URL)
  })

  it('builds image endpoint URLs on the chosen base', () => {
    expect(aiFlyerOpenAiImagesUrl('https://us.api.openai.com/v1', 'generations')).toBe(
      'https://us.api.openai.com/v1/images/generations'
    )
    expect(aiFlyerOpenAiImagesUrl('', 'edits')).toBe('https://api.openai.com/v1/images/edits')
  })
})
