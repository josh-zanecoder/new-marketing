import {
  AI_FLYER_KMS_DEFAULT_KEY_NAME,
  AI_FLYER_KMS_DEFAULT_KEY_RING,
  AI_FLYER_KMS_DEFAULT_LOCATION,
  ENV_GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE,
  ENV_GCP_KMS_AI_FLYER_KEY_NAME,
  ENV_GCP_KMS_AI_FLYER_KEY_RING,
  ENV_GCP_KMS_LOCATION,
  ENV_GCP_PROJECT_ID
} from '~~/shared/constants/aiFlyerKms'

/**
 * Full CryptoKey resource, or composed from project + ring/key env defaults.
 */
export function resolveAiFlyerKmsKeyResourceName(
  env: NodeJS.ProcessEnv = process.env
): string | null {
  const full = String(env[ENV_GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE] || '').trim()
  if (full) return full

  const projectId = String(
    env[ENV_GCP_PROJECT_ID] ||
      env.GCS_PROJECT_ID ||
      env.GOOGLE_CLOUD_PROJECT_ID ||
      env.CLOUD_TASKS_PROJECT_ID ||
      ''
  ).trim()
  if (!projectId) return null

  const location =
    String(env[ENV_GCP_KMS_LOCATION] || '').trim() || AI_FLYER_KMS_DEFAULT_LOCATION
  const ring =
    String(env[ENV_GCP_KMS_AI_FLYER_KEY_RING] || '').trim() ||
    AI_FLYER_KMS_DEFAULT_KEY_RING
  const key =
    String(env[ENV_GCP_KMS_AI_FLYER_KEY_NAME] || '').trim() ||
    AI_FLYER_KMS_DEFAULT_KEY_NAME

  return `projects/${projectId}/locations/${location}/keyRings/${ring}/cryptoKeys/${key}`
}
