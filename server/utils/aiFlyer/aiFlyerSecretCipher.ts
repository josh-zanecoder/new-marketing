import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import {
  AI_FLYER_MASTER_KEY_HEX_LENGTH,
  AI_FLYER_SECRET_FP_KMS,
  AI_FLYER_SECRET_FP_LOCAL,
  AI_FLYER_SECRET_STORAGE_PREFIX,
  ENV_AI_FLYER_MASTER_KEY_HEX,
  ENV_ENABLE_AI_FLYER_CONFIG_KMS,
  isAiFlyerSecretEnvelope
} from '~~/shared/constants/aiFlyerKms'
import { buildAiFlyerKmsClient } from './buildAiFlyerKmsClient'
import { resolveAiFlyerKmsKeyResourceName } from './resolveAiFlyerKmsKeyResourceName'

type AiFlyerSecretEnvelope = {
  v: 1
  fp: string
  iv: string
  ct: string
  wdek?: string
}

function decodeEnvelope(stored: string): AiFlyerSecretEnvelope | null {
  if (!isAiFlyerSecretEnvelope(stored)) return null
  try {
    const b64 = stored.slice(AI_FLYER_SECRET_STORAGE_PREFIX.length)
    const json = Buffer.from(b64, 'base64').toString('utf8')
    const parsed = JSON.parse(json) as Partial<AiFlyerSecretEnvelope>
    if (!parsed || parsed.v !== 1 || !parsed.fp || !parsed.iv || !parsed.ct) {
      return null
    }
    return parsed as AiFlyerSecretEnvelope
  } catch {
    return null
  }
}

function encodeEnvelope(payload: AiFlyerSecretEnvelope): string {
  return (
    AI_FLYER_SECRET_STORAGE_PREFIX +
    Buffer.from(JSON.stringify(payload), 'utf8').toString('base64')
  )
}

function loadLocalMasterKey(hex: string | null | undefined): Buffer | null {
  const trimmed = typeof hex === 'string' ? hex.trim() : ''
  if (!trimmed || trimmed.length !== AI_FLYER_MASTER_KEY_HEX_LENGTH) {
    return null
  }
  try {
    return Buffer.from(trimmed, 'hex')
  } catch {
    return null
  }
}

function aesGcmEncrypt(
  plaintextUtf8: string,
  dek: Buffer,
  fp: string
): Omit<AiFlyerSecretEnvelope, 'wdek'> {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', dek, iv)
  const enc = Buffer.concat([cipher.update(plaintextUtf8, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  const ct = Buffer.concat([enc, tag]).toString('base64')
  return {
    v: 1,
    fp,
    iv: iv.toString('base64'),
    ct
  }
}

function aesGcmDecrypt(payload: Pick<AiFlyerSecretEnvelope, 'iv' | 'ct'>, dek: Buffer): string {
  const iv = Buffer.from(payload.iv, 'base64')
  const combined = Buffer.from(payload.ct, 'base64')
  if (combined.length < 17) {
    throw new Error('Invalid AI flyer ciphertext')
  }
  const tag = combined.subarray(combined.length - 16)
  const enc = combined.subarray(0, combined.length - 16)
  const decipher = createDecipheriv('aes-256-gcm', dek, iv)
  decipher.setAuthTag(tag)
  return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8')
}

export type AiFlyerSecretCipher = {
  isConfigured: () => boolean
  encryptUtf8: (plaintext: string) => Promise<string>
  decryptToUtf8: (stored: string) => Promise<string>
}

export function createAiFlyerSecretCipher(
  env: NodeJS.ProcessEnv = process.env
): AiFlyerSecretCipher {
  const kmsEnabled = env[ENV_ENABLE_AI_FLYER_CONFIG_KMS] !== 'false'
  const kmsKeyResourceName = resolveAiFlyerKmsKeyResourceName(env)
  const localKey = loadLocalMasterKey(env[ENV_AI_FLYER_MASTER_KEY_HEX])
  const kmsReady = Boolean(kmsKeyResourceName && kmsEnabled)
  const configured = kmsReady || Boolean(localKey)

  if (!configured) {
    console.warn(
      '[aiFlyerKms] encryption not configured; set GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE or AI_FLYER_MASTER_KEY_HEX'
    )
  }

  return {
    isConfigured() {
      return configured
    },

    async encryptUtf8(plaintext) {
      const text = typeof plaintext === 'string' ? plaintext : ''
      if (!text) {
        throw new Error('Cannot encrypt empty AI flyer API key')
      }

      if (kmsReady && kmsKeyResourceName) {
        const dek = randomBytes(32)
        const inner = aesGcmEncrypt(text, dek, AI_FLYER_SECRET_FP_LOCAL)
        try {
          const client = buildAiFlyerKmsClient(env)
          const [encryptResp] = await client.encrypt({
            name: kmsKeyResourceName,
            plaintext: dek
          })
          const ciphertext = encryptResp.ciphertext
          if (!ciphertext) {
            throw new Error('KMS encrypt returned empty ciphertext')
          }
          const wrapped = Buffer.from(ciphertext).toString('base64')
          return encodeEnvelope({
            ...inner,
            fp: AI_FLYER_SECRET_FP_KMS,
            wdek: wrapped
          })
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          if (!localKey) {
            console.error('[aiFlyerKms] KMS encrypt failed', { error: message })
            throw new Error(`AI flyer KMS encrypt failed: ${message}`, { cause: error })
          }
          console.error('[aiFlyerKms] KMS encrypt failed; using local fallback', {
            error: message
          })
        }
      }

      if (!localKey) {
        throw new Error(
          'AI flyer encryption is not configured: set GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE or AI_FLYER_MASTER_KEY_HEX'
        )
      }
      return encodeEnvelope(aesGcmEncrypt(text, localKey, AI_FLYER_SECRET_FP_LOCAL))
    },

    async decryptToUtf8(stored) {
      const payload = decodeEnvelope(stored)
      if (!payload) {
        throw new Error('Invalid AI flyer secret envelope')
      }

      if (payload.fp === AI_FLYER_SECRET_FP_KMS) {
        if (!payload.wdek) {
          throw new Error('Missing wrapped DEK')
        }
        if (!kmsKeyResourceName) {
          throw new Error('KMS key path not configured for decrypt')
        }
        const client = buildAiFlyerKmsClient(env)
        const [decryptResp] = await client.decrypt({
          name: kmsKeyResourceName,
          ciphertext: Buffer.from(payload.wdek, 'base64')
        })
        const pt = decryptResp.plaintext
        if (!pt) {
          throw new Error('KMS decrypt returned empty plaintext')
        }
        return aesGcmDecrypt(payload, Buffer.from(pt))
      }

      if (payload.fp === AI_FLYER_SECRET_FP_LOCAL) {
        if (!localKey) {
          throw new Error('AI_FLYER_MASTER_KEY_HEX not configured')
        }
        return aesGcmDecrypt(payload, localKey)
      }

      throw new Error(`Unsupported AI flyer payload fingerprint: ${payload.fp}`)
    }
  }
}

let defaultCipher: AiFlyerSecretCipher | null = null

export function getAiFlyerSecretCipher(
  env: NodeJS.ProcessEnv = process.env
): AiFlyerSecretCipher {
  if (!defaultCipher) {
    defaultCipher = createAiFlyerSecretCipher(env)
  }
  return defaultCipher
}

/** @internal test helper */
export function resetAiFlyerSecretCipherForTests(): void {
  defaultCipher = null
}

export { isAiFlyerSecretEnvelope }
