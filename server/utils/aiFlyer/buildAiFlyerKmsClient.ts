import { KeyManagementServiceClient } from '@google-cloud/kms'

function decodePrivateKey(raw: string, base64Raw: string): string {
  const fromB64 = String(base64Raw ?? '').trim()
  if (fromB64) {
    try {
      return Buffer.from(fromB64, 'base64').toString('utf8').replace(/\\n/g, '\n').trim()
    } catch {
      return ''
    }
  }
  return String(raw ?? '').replace(/\\n/g, '\n').trim()
}

/**
 * KMS client using the same GCS / GCP service-account env already used by new-marketing.
 */
export function buildAiFlyerKmsClient(
  env: NodeJS.ProcessEnv = process.env
): KeyManagementServiceClient {
  const projectId = String(
    env.GCS_PROJECT_ID ||
      env.GCP_PROJECT_ID ||
      env.GOOGLE_CLOUD_PROJECT_ID ||
      env.CLOUD_TASKS_PROJECT_ID ||
      env.FIREBASE_PROJECT_ID ||
      ''
  ).trim()

  const clientEmail = String(
    env.GCS_CLIENT_EMAIL || env.GCP_CLIENT_EMAIL || env.FIREBASE_CLIENT_EMAIL || ''
  ).trim()
  const privateKey = decodePrivateKey(
    String(env.GCS_PRIVATE_KEY || env.GCP_PRIVATE_KEY || env.FIREBASE_PRIVATE_KEY || ''),
    String(env.GCS_PRIVATE_KEY_BASE64 || '')
  )

  if (clientEmail && privateKey) {
    return new KeyManagementServiceClient({
      ...(projectId ? { projectId } : {}),
      credentials: {
        client_email: clientEmail,
        private_key: privateKey
      }
    })
  }

  return new KeyManagementServiceClient(projectId ? { projectId } : {})
}
