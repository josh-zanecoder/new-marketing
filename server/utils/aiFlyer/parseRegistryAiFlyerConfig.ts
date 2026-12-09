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
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import {
  isAiFlyerBrandGuidelinesConfigured,
  parseAiFlyerBrandGuidelines,
  type AiFlyerBrandGuidelines
} from '~~/shared/utils/parseAiFlyerBrandGuidelines'

export type RegistryAiFlyerConfig = {
  allowTenantAiFlyers: boolean
  aiFlyerProvider: AiFlyerProvider | null
  aiFlyerModel: AiFlyerModelId | null
  aiFlyerOpenAiBaseUrl: string
  aiFlyerApiKeyConfigured: boolean
  aiFlyerApiKeyPrefix: string | null
  aiFlyerBrandGuidelines: AiFlyerBrandGuidelines
  aiFlyerBrandGuidelinesConfigured: boolean
}

export function parseRegistryAllowTenantAiFlyers(doc: RegistryTenantDoc): boolean {
  return parseAllowTenantAiFlyers(doc.allowTenantAiFlyers)
}

export function parseRegistryAiFlyerConfig(doc: RegistryTenantDoc): RegistryAiFlyerConfig {
  const allowTenantAiFlyers = parseRegistryAllowTenantAiFlyers(doc)
  const aiFlyerProvider = parseAiFlyerProvider(doc.aiFlyerProvider)
  const aiFlyerModel = aiFlyerProvider
    ? parseAiFlyerModel(aiFlyerProvider, doc.aiFlyerModel)
    : null

  const ciphertext =
    typeof doc.aiFlyerApiKeyCiphertext === 'string' && doc.aiFlyerApiKeyCiphertext.trim()
      ? doc.aiFlyerApiKeyCiphertext.trim()
      : null
  const configured = Boolean(ciphertext && isAiFlyerSecretEnvelope(ciphertext))

  const prefixRaw = doc.aiFlyerApiKeyPrefix
  const aiFlyerApiKeyPrefix =
    typeof prefixRaw === 'string' && prefixRaw.trim() ? prefixRaw.trim() : null

  const aiFlyerBrandGuidelines = parseAiFlyerBrandGuidelines(doc.aiFlyerBrandGuidelines)

  return {
    allowTenantAiFlyers,
    aiFlyerProvider,
    aiFlyerModel,
    aiFlyerOpenAiBaseUrl: parseAiFlyerOpenAiBaseUrl(doc.aiFlyerOpenAiBaseUrl),
    aiFlyerApiKeyConfigured: configured,
    aiFlyerApiKeyPrefix: configured ? aiFlyerApiKeyPrefix : null,
    aiFlyerBrandGuidelines,
    aiFlyerBrandGuidelinesConfigured: isAiFlyerBrandGuidelinesConfigured(
      aiFlyerBrandGuidelines
    )
  }
}
