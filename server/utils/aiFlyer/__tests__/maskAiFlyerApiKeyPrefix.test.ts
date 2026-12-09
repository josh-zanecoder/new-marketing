import { describe, expect, it } from 'vitest'
import {
  maskAiFlyerApiKeyPrefix,
  normalizeAiFlyerApiKeyInput
} from '../maskAiFlyerApiKeyPrefix'

describe('maskAiFlyerApiKeyPrefix', () => {
  it('masks long keys', () => {
    expect(maskAiFlyerApiKeyPrefix('sk-abcdefghijklmnop')).toBe('sk-a…mnop')
  })

  it('handles short or empty input', () => {
    expect(maskAiFlyerApiKeyPrefix('short')).toBe('••••')
    expect(maskAiFlyerApiKeyPrefix('')).toBeNull()
  })
})

describe('normalizeAiFlyerApiKeyInput', () => {
  it('trims or clears', () => {
    expect(normalizeAiFlyerApiKeyInput('  abc  ')).toBe('abc')
    expect(normalizeAiFlyerApiKeyInput('')).toBeNull()
    expect(normalizeAiFlyerApiKeyInput(null)).toBeNull()
  })

  it('rejects oversized plaintext keys', () => {
    expect(() => normalizeAiFlyerApiKeyInput('k'.repeat(600))).toThrow(/at most/)
  })
})
