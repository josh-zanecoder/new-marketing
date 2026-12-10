import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import { parseAllowTenantAiFlyers } from '~~/shared/allowTenantAiFlyers'
import {
  parseAiFlyerProvider,
  type AiFlyerProvider
} from '~~/shared/constants/aiFlyerProvider'
import {
  parseAiFlyerModel,
  type AiFlyerModelId
} from '~~/shared/constants/aiFlyerGenerateModels'
import { isAiFlyerSecretEnvelope } from '~~/shared/constants/aiFlyerKms'
import { parseAiFlyerOpenAiBaseUrl } from '~~/shared/constants/aiFlyerOpenAiBaseUrl'
import { getAiFlyerSecretCipher } from './aiFlyerSecretCipher'

export type ResolvedTenantAiFlyerApiKey = {
  provider: AiFlyerProvider
  apiKey: string
  model: AiFlyerModelId
  /** OpenAI only: API base URL (data-residency projects need their regional host). */
  openAiBaseUrl: string
}

/**
 * Decrypts the tenant AI flyer API key for server-side generation.
 * Returns null when AI flyers are off or credentials are incomplete.
 */
export async function resolveTenantAiFlyerApiKey(
  doc: RegistryTenantDoc | null | undefined
): Promise<ResolvedTenantAiFlyerApiKey | null> {
  if (!parseAllowTenantAiFlyers(doc?.allowTenantAiFlyers)) return null

  const provider = parseAiFlyerProvider(doc?.aiFlyerProvider)
  if (!provider) return null

  const ciphertext =
    typeof doc?.aiFlyerApiKeyCiphertext === 'string'
      ? doc.aiFlyerApiKeyCiphertext.trim()
      : ''
  if (!ciphertext || !isAiFlyerSecretEnvelope(ciphertext)) return null

  const cipher = getAiFlyerSecretCipher()
  if (!cipher.isConfigured()) {
    throw new Error(
      'AI flyer encryption is not configured: set GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE or AI_FLYER_MASTER_KEY_HEX'
    )
  }

  const apiKey = await cipher.decryptToUtf8(ciphertext)
  if (!apiKey.trim()) return null
  return {
    provider,
    apiKey,
    model: parseAiFlyerModel(provider, doc?.aiFlyerModel),
    openAiBaseUrl: parseAiFlyerOpenAiBaseUrl(doc?.aiFlyerOpenAiBaseUrl)
  }
}
