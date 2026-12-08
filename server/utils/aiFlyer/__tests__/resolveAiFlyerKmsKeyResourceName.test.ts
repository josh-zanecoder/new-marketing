import { describe, expect, it } from 'vitest'
import {
  ENV_GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE,
  ENV_GCP_KMS_AI_FLYER_KEY_NAME,
  ENV_GCP_KMS_AI_FLYER_KEY_RING,
  ENV_GCP_KMS_LOCATION,
  ENV_GCP_PROJECT_ID
} from '~~/shared/constants/aiFlyerKms'
import { resolveAiFlyerKmsKeyResourceName } from '../resolveAiFlyerKmsKeyResourceName'

describe('resolveAiFlyerKmsKeyResourceName', () => {
  it('prefers the full crypto key resource env', () => {
    const full =
      'projects/demo/locations/global/keyRings/ring/cryptoKeys/key'
    expect(
      resolveAiFlyerKmsKeyResourceName({
        [ENV_GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE]: full,
        [ENV_GCP_PROJECT_ID]: 'ignored'
      })
    ).toBe(full)
  })

  it('composes from project + ring/key defaults', () => {
    expect(
      resolveAiFlyerKmsKeyResourceName({
        [ENV_GCP_PROJECT_ID]: 'my-proj',
        [ENV_GCP_KMS_LOCATION]: 'us-central1',
        [ENV_GCP_KMS_AI_FLYER_KEY_RING]: 'marketing-ring',
        [ENV_GCP_KMS_AI_FLYER_KEY_NAME]: 'ai-keys'
      })
    ).toBe(
      'projects/my-proj/locations/us-central1/keyRings/marketing-ring/cryptoKeys/ai-keys'
    )
  })

  it('returns null without project or full resource', () => {
    expect(resolveAiFlyerKmsKeyResourceName({})).toBeNull()
  })
})
