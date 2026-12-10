/** Prefixed envelope for tenant AI flyer API keys at rest. */
export const AI_FLYER_SECRET_STORAGE_PREFIX = '__NMAIFLYER1__:'

export const AI_FLYER_SECRET_FP_KMS = 'nm-aiflyer-kms-v1'
export const AI_FLYER_SECRET_FP_LOCAL = 'nm-aiflyer-local-v1'

/** Full CryptoKey resource name (preferred). */
export const ENV_GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE =
  'GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE'

export const ENV_GCP_PROJECT_ID = 'GCP_PROJECT_ID'
export const ENV_GCP_KMS_LOCATION = 'GCP_KMS_LOCATION'
export const ENV_GCP_KMS_AI_FLYER_KEY_RING = 'GCP_KMS_AI_FLYER_KEY_RING'
export const ENV_GCP_KMS_AI_FLYER_KEY_NAME = 'GCP_KMS_AI_FLYER_KEY_NAME'
export const ENV_ENABLE_AI_FLYER_CONFIG_KMS = 'ENABLE_AI_FLYER_CONFIG_KMS'

/** 32-byte AES key as 64 hex chars — local/dev fallback when KMS is off. */
export const ENV_AI_FLYER_MASTER_KEY_HEX = 'AI_FLYER_MASTER_KEY_HEX'

export const AI_FLYER_KMS_DEFAULT_LOCATION = 'us-west1'
export const AI_FLYER_KMS_DEFAULT_KEY_RING = 'new-marketing-kms'
export const AI_FLYER_KMS_DEFAULT_KEY_NAME = 'ai-flyer-secrets'

export const AI_FLYER_MASTER_KEY_HEX_LENGTH = 64

export function isAiFlyerSecretEnvelope(stored: unknown): boolean {
  return typeof stored === 'string' && stored.startsWith(AI_FLYER_SECRET_STORAGE_PREFIX)
}
