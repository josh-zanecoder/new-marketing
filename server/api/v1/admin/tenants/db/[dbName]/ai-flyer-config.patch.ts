import { getRegistryConnection } from '@server/lib/mongoose'
import { isAdminAuthContext } from '@server/tenant/registry-auth'
import type { RegistryTenantDoc } from '@server/types/registry/registryTenant.types'
import {
  parseAiFlyerProvider,
  type AiFlyerProvider
} from '~~/shared/constants/aiFlyerProvider'
import {
  aiFlyerModelsForProvider,
  parseAiFlyerModel,
  type AiFlyerModelId
} from '~~/shared/constants/aiFlyerGenerateModels'
import { getAiFlyerSecretCipher } from '@server/utils/aiFlyer/aiFlyerSecretCipher'
import {
  maskAiFlyerApiKeyPrefix,
  normalizeAiFlyerApiKeyInput
} from '@server/utils/aiFlyer/maskAiFlyerApiKeyPrefix'
import { toTenantAdminRow } from '@server/utils/registry/tenantAdminRow'
import { aiFlyerOpenAiBaseUrlUpdate } from '@server/utils/aiFlyer/aiFlyerOpenAiBaseUrlUpdate'
import {
  isAiFlyerBrandGuidelinesConfigured,
  parseAiFlyerBrandGuidelines
} from '~~/shared/utils/parseAiFlyerBrandGuidelines'
import { gateAiFlyerComplianceFooter } from '~~/shared/utils/gateAiFlyerComplianceFooter'

type AiFlyerConfigBody = {
  aiFlyerProvider?: unknown
  /** Allowlisted model id for the (next) provider. */
  aiFlyerModel?: unknown
  /** OpenAI API base URL (https on openai.com); blank / default clears. */
  aiFlyerOpenAiBaseUrl?: unknown
  /** New plaintext key to encrypt; omit to leave unchanged; null/'' to clear. */
  aiFlyerApiKey?: string | null
  clearAiFlyerApiKey?: boolean
  /** Replace per-tenant brand guidelines (parsed/normalized). */
  aiFlyerBrandGuidelines?: unknown
}

/**
 * Superadmin-only: set AI flyer provider, model, OpenAI base URL, KMS-encrypted API key, and/or brand guidelines.
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth as unknown
  if (!isAdminAuthContext(auth)) {
    throw createError({ statusCode: 403, message: 'Admin access required' })
  }

  const raw = getRouterParam(event, 'dbName') ?? ''
  const dbName = decodeURIComponent(raw)
  if (!dbName) {
    throw createError({ statusCode: 400, message: 'Missing tenant db name' })
  }

  const body = (await readBody<AiFlyerConfigBody>(event)) ?? {}
  const hasProvider = Object.prototype.hasOwnProperty.call(body, 'aiFlyerProvider')
  const hasModel = Object.prototype.hasOwnProperty.call(body, 'aiFlyerModel')
  const hasKey = Object.prototype.hasOwnProperty.call(body, 'aiFlyerApiKey')
  const clearKey = body.clearAiFlyerApiKey === true
  const hasBrand = Object.prototype.hasOwnProperty.call(body, 'aiFlyerBrandGuidelines')
  const hasBaseUrl = Object.prototype.hasOwnProperty.call(body, 'aiFlyerOpenAiBaseUrl')

  if (!hasProvider && !hasModel && !hasKey && !clearKey && !hasBrand && !hasBaseUrl) {
    throw createError({
      statusCode: 400,
      message:
        'Provide aiFlyerProvider, aiFlyerModel, aiFlyerOpenAiBaseUrl, aiFlyerApiKey (or clearAiFlyerApiKey), and/or aiFlyerBrandGuidelines'
    })
  }

  const registryConn = await getRegistryConnection()
  const existing = (await registryConn
    .collection('clients')
    .findOne({ dbName })) as RegistryTenantDoc | null

  if (!existing) {
    throw createError({ statusCode: 404, message: 'Tenant not found' })
  }

  let nextProvider: AiFlyerProvider | null | undefined
  if (hasProvider) {
    if (body.aiFlyerProvider === null || body.aiFlyerProvider === '') {
      nextProvider = null
    } else {
      const parsed = parseAiFlyerProvider(body.aiFlyerProvider)
      if (!parsed) {
        throw createError({
          statusCode: 400,
          message: 'aiFlyerProvider must be openai, anthropic, or gemini'
        })
      }
      nextProvider = parsed
    }
  }

  const effectiveProvider: AiFlyerProvider | null =
    nextProvider !== undefined
      ? nextProvider
      : parseAiFlyerProvider(existing.aiFlyerProvider)

  let nextModel: AiFlyerModelId | null | undefined
  if (hasModel) {
    if (body.aiFlyerModel === null || body.aiFlyerModel === '') {
      nextModel = null
    } else if (!effectiveProvider) {
      throw createError({
        statusCode: 400,
        message: 'Set aiFlyerProvider before choosing aiFlyerModel'
      })
    } else {
      const allowed = aiFlyerModelsForProvider(effectiveProvider)
      const id = typeof body.aiFlyerModel === 'string' ? body.aiFlyerModel.trim() : ''
      if (!(allowed as readonly string[]).includes(id)) {
        throw createError({
          statusCode: 400,
          message: `aiFlyerModel must be one of: ${allowed.join(', ')}`
        })
      }
      nextModel = id as AiFlyerModelId
    }
  } else if (nextProvider !== undefined && nextProvider !== null) {
    // Provider changed without an explicit model → keep if still valid, else default.
    nextModel = parseAiFlyerModel(nextProvider, existing.aiFlyerModel)
  } else if (nextProvider === null) {
    nextModel = null
  }

  const $set: Record<string, unknown> = {}
  const $unset: Record<string, ''> = {}

  if (nextProvider !== undefined) {
    if (nextProvider === null) $unset.aiFlyerProvider = ''
    else $set.aiFlyerProvider = nextProvider
  }

  if (nextModel !== undefined) {
    if (nextModel === null) $unset.aiFlyerModel = ''
    else $set.aiFlyerModel = nextModel
  }

  if (hasBaseUrl) {
    const baseUrl = aiFlyerOpenAiBaseUrlUpdate(body.aiFlyerOpenAiBaseUrl)
    if ('set' in baseUrl) $set.aiFlyerOpenAiBaseUrl = baseUrl.set
    else $unset.aiFlyerOpenAiBaseUrl = ''
  }

  if (clearKey) {
    $unset.aiFlyerApiKeyCiphertext = ''
    $unset.aiFlyerApiKeyPrefix = ''
  } else if (hasKey) {
    let plaintext: string | null
    try {
      plaintext = normalizeAiFlyerApiKeyInput(body.aiFlyerApiKey)
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Invalid API key'
      throw createError({ statusCode: 400, message })
    }
    if (!plaintext) {
      $unset.aiFlyerApiKeyCiphertext = ''
      $unset.aiFlyerApiKeyPrefix = ''
    } else {
      const cipher = getAiFlyerSecretCipher()
      if (!cipher.isConfigured()) {
        throw createError({
          statusCode: 503,
          message:
            'AI flyer encryption is not configured. Set GCP_KMS_AI_FLYER_CRYPTO_KEY_RESOURCE (or AI_FLYER_MASTER_KEY_HEX for local).'
        })
      }
      try {
        $set.aiFlyerApiKeyCiphertext = await cipher.encryptUtf8(plaintext)
        $set.aiFlyerApiKeyPrefix = maskAiFlyerApiKeyPrefix(plaintext)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        console.error('[aiFlyerConfig] encrypt failed', { dbName, error: message })
        throw createError({
          statusCode: 500,
          message: 'Could not encrypt AI flyer API key'
        })
      }
    }
  }

  if (hasBrand) {
    const guidelines = gateAiFlyerComplianceFooter(
      parseAiFlyerBrandGuidelines(body.aiFlyerBrandGuidelines),
      existing.aiFlyerBrandGuidelines,
      existing.allowTenantAiFlyerComplianceAssets
    )
    if (!isAiFlyerBrandGuidelinesConfigured(guidelines)) {
      $unset.aiFlyerBrandGuidelines = ''
    } else {
      $set.aiFlyerBrandGuidelines = guidelines
    }
  }

  const update: Record<string, unknown> = {}
  if (Object.keys($set).length) update.$set = $set
  if (Object.keys($unset).length) update.$unset = $unset

  if (Object.keys(update).length) {
    await registryConn.collection('clients').updateOne({ dbName }, update)
  }

  const doc = await registryConn.collection('clients').findOne({ dbName })
  const tenant = doc ? toTenantAdminRow(doc as RegistryTenantDoc) : null
  if (!tenant) {
    throw createError({ statusCode: 500, message: 'Failed to load updated tenant' })
  }

  return { ok: true, tenant }
})
