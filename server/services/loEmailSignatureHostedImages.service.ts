import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Storage, type Bucket } from '@google-cloud/storage'
import {
  LO_EMAIL_SIGNATURE_ASSET_FILES,
  LO_EMAIL_SIGNATURE_GCS_OBJECT_PREFIX,
  applyLoEmailSignatureHostedImageUrls,
  type LoEmailSignatureAssetKey,
  type LoEmailSignatureHostedUrls
} from '~~/shared/emailLoSignatureAssets'
import { LO_EMAIL_SIGNATURE_COMPANY } from '~~/shared/emailLoSignature'
import { buildPublicGcsObjectUrl } from '~~/shared/customMarketingHostedImages'

type GcsEnv = {
  bucketName: string
  projectId: string
  clientEmail: string
  privateKey: string
}

let storageClient: Storage | null = null
let cachedBucketName = ''
let cachedHostedUrls: LoEmailSignatureHostedUrls | null = null

function decodeGcsPrivateKey(raw: string, base64Raw: string): string {
  const fromB64 = String(base64Raw ?? '').trim()
  if (fromB64) {
    try {
      return Buffer.from(fromB64, 'base64').toString('utf8').replace(/\\n/g, '\n').trim()
    } catch {
      throw createError({
        statusCode: 500,
        message: 'Invalid GCS_PRIVATE_KEY_BASE64 (could not decode).'
      })
    }
  }
  return String(raw ?? '').replace(/\\n/g, '\n').trim()
}

function readGcsEnv(): GcsEnv {
  const config = useRuntimeConfig()
  const bucketName = String(
    (config.gcsBucket as string) ||
      process.env.GCS_BUCKET ||
      process.env.MARKETING_GCS_BUCKET ||
      process.env.GCP_BUCKET_NAME ||
      ''
  ).trim()
  const projectId = String(
    (config.gcsProjectId as string) ||
      process.env.GCS_PROJECT_ID ||
      process.env.GCP_PROJECT_ID ||
      process.env.CLOUD_TASKS_PROJECT_ID ||
      (config.firebaseProjectId as string) ||
      process.env.FIREBASE_PROJECT_ID ||
      ''
  ).trim()
  const clientEmail = String(
    (config.gcsClientEmail as string) ||
      process.env.GCS_CLIENT_EMAIL ||
      process.env.GCP_CLIENT_EMAIL ||
      (config.firebaseClientEmail as string) ||
      process.env.FIREBASE_CLIENT_EMAIL ||
      ''
  ).trim()
  const privateKey = decodeGcsPrivateKey(
    String(
      (config.gcsPrivateKey as string) ||
        process.env.GCS_PRIVATE_KEY ||
        process.env.GCP_PRIVATE_KEY ||
        (config.firebasePrivateKey as string) ||
        process.env.FIREBASE_PRIVATE_KEY ||
        ''
    ),
    String((config.gcsPrivateKeyBase64 as string) || process.env.GCS_PRIVATE_KEY_BASE64 || '')
  )

  if (!bucketName) {
    throw createError({
      statusCode: 503,
      message:
        'GCS is not configured. Set GCS_BUCKET so LO email signature images can be hosted for Gmail.'
    })
  }

  return { bucketName, projectId, clientEmail, privateKey }
}

function getGcsBucket(): Bucket {
  const env = readGcsEnv()
  if (!storageClient || cachedBucketName !== env.bucketName) {
    const options: ConstructorParameters<typeof Storage>[0] = {}
    if (env.projectId) options.projectId = env.projectId
    if (env.clientEmail && env.privateKey) {
      options.credentials = {
        client_email: env.clientEmail,
        private_key: env.privateKey
      }
    }
    storageClient = new Storage(options)
    cachedBucketName = env.bucketName
  }
  return storageClient.bucket(env.bucketName)
}

function localAssetPath(fileName: string): string {
  return resolve(process.cwd(), 'public/email-signature', fileName)
}

async function ensureObjectUploaded(bucket: Bucket, fileName: string): Promise<string> {
  const objectPath = `${LO_EMAIL_SIGNATURE_GCS_OBJECT_PREFIX}/${fileName}`
  const file = bucket.file(objectPath)
  const [exists] = await file.exists()
  if (!exists) {
    const buffer = readFileSync(localAssetPath(fileName))
    await file.save(buffer, {
      resumable: false,
      metadata: {
        contentType: 'image/png',
        cacheControl: 'public, max-age=31536000',
        metadata: {
          purpose: 'lo-email-signature',
          uploadedAt: new Date().toISOString()
        }
      }
    })
    try {
      await file.makePublic()
    } catch (err: unknown) {
      console.error(
        '[loEmailSignatureGcs] makePublic skipped',
        err instanceof Error ? err.message : 'unknown'
      )
    }
  }
  return buildPublicGcsObjectUrl(bucket.name, objectPath)
}

/**
 * Upload signature PNGs once to a fixed shared GCS prefix and return public HTTPS URLs.
 * Gmail strips data:image embeds; these URLs keep logo + social icons visible.
 */
export async function ensureLoEmailSignatureHostedImageUrls(): Promise<LoEmailSignatureHostedUrls> {
  if (cachedHostedUrls) return cachedHostedUrls

  const bucket = getGcsBucket()
  const entries = Object.entries(LO_EMAIL_SIGNATURE_ASSET_FILES) as Array<
    [LoEmailSignatureAssetKey, string]
  >
  const urls = {} as LoEmailSignatureHostedUrls
  for (const [key, fileName] of entries) {
    urls[key] = await ensureObjectUploaded(bucket, fileName)
  }
  cachedHostedUrls = urls
  return urls
}

/** Rewrite signature images in final send HTML to HTTPS GCS URLs. */
export async function hostLoEmailSignatureImagesInHtml(html: string): Promise<string> {
  const urls = await ensureLoEmailSignatureHostedImageUrls()
  return applyLoEmailSignatureHostedImageUrls(html, urls, LO_EMAIL_SIGNATURE_COMPANY)
}

/** Test helper — clear in-memory cache between suites. */
export function clearLoEmailSignatureHostedUrlCacheForTests(): void {
  cachedHostedUrls = null
}
