import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  ENV_AI_FLYER_MASTER_KEY_HEX,
  ENV_ENABLE_AI_FLYER_CONFIG_KMS
} from '~~/shared/constants/aiFlyerKms'
import {
  createAiFlyerSecretCipher,
  resetAiFlyerSecretCipherForTests
} from '../aiFlyerSecretCipher'
import { resolveTenantAiFlyerApiKey } from '../resolveTenantAiFlyerApiKey'

const LOCAL_KEY = 'b'.repeat(64)

describe('resolveTenantAiFlyerApiKey', () => {
  beforeEach(() => {
    resetAiFlyerSecretCipherForTests()
    process.env[ENV_AI_FLYER_MASTER_KEY_HEX] = LOCAL_KEY
    process.env[ENV_ENABLE_AI_FLYER_CONFIG_KMS] = 'false'
  })

  afterEach(() => {
    resetAiFlyerSecretCipherForTests()
    Reflect.deleteProperty(process.env, ENV_AI_FLYER_MASTER_KEY_HEX)
    Reflect.deleteProperty(process.env, ENV_ENABLE_AI_FLYER_CONFIG_KMS)
  })

  it('returns null when AI flyers are off', async () => {
    expect(
      await resolveTenantAiFlyerApiKey({
        allowTenantAiFlyers: false,
        aiFlyerProvider: 'openai'
      })
    ).toBeNull()
  })

  it('decrypts when allowed and ciphertext is present', async () => {
    const cipher = createAiFlyerSecretCipher({
      [ENV_AI_FLYER_MASTER_KEY_HEX]: LOCAL_KEY,
      [ENV_ENABLE_AI_FLYER_CONFIG_KMS]: 'false'
    })
    const ciphertext = await cipher.encryptUtf8('sk-live-test')
    resetAiFlyerSecretCipherForTests()

    const resolved = await resolveTenantAiFlyerApiKey({
      allowTenantAiFlyers: true,
      aiFlyerProvider: 'anthropic',
      aiFlyerModel: 'claude-sonnet-5-5',
      aiFlyerApiKeyCiphertext: ciphertext
    })
    expect(resolved).toEqual({
      provider: 'anthropic',
      apiKey: 'sk-live-test',
      model: 'claude-sonnet-5-5',
      openAiBaseUrl: 'https://api.openai.com/v1'
    })
  })
})
