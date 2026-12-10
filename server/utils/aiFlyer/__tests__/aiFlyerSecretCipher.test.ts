import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  AI_FLYER_SECRET_STORAGE_PREFIX,
  ENV_AI_FLYER_MASTER_KEY_HEX,
  ENV_ENABLE_AI_FLYER_CONFIG_KMS
} from '~~/shared/constants/aiFlyerKms'
import {
  createAiFlyerSecretCipher,
  isAiFlyerSecretEnvelope,
  resetAiFlyerSecretCipherForTests
} from '../aiFlyerSecretCipher'

const LOCAL_KEY = 'a'.repeat(64)

describe('aiFlyerSecretCipher', () => {
  beforeEach(() => {
    resetAiFlyerSecretCipherForTests()
  })

  afterEach(() => {
    resetAiFlyerSecretCipherForTests()
  })

  it('round-trips with local master key', async () => {
    const cipher = createAiFlyerSecretCipher({
      [ENV_AI_FLYER_MASTER_KEY_HEX]: LOCAL_KEY,
      [ENV_ENABLE_AI_FLYER_CONFIG_KMS]: 'false'
    })
    expect(cipher.isConfigured()).toBe(true)
    const stored = await cipher.encryptUtf8('sk-test-secret-value')
    expect(isAiFlyerSecretEnvelope(stored)).toBe(true)
    expect(stored.startsWith(AI_FLYER_SECRET_STORAGE_PREFIX)).toBe(true)
    const plain = await cipher.decryptToUtf8(stored)
    expect(plain).toBe('sk-test-secret-value')
  })

  it('is not configured without KMS or local key', () => {
    const cipher = createAiFlyerSecretCipher({
      [ENV_ENABLE_AI_FLYER_CONFIG_KMS]: 'false'
    })
    expect(cipher.isConfigured()).toBe(false)
  })

  it('rejects empty plaintext', async () => {
    const cipher = createAiFlyerSecretCipher({
      [ENV_AI_FLYER_MASTER_KEY_HEX]: LOCAL_KEY,
      [ENV_ENABLE_AI_FLYER_CONFIG_KMS]: 'false'
    })
    await expect(cipher.encryptUtf8('')).rejects.toThrow(/empty/i)
  })
})
