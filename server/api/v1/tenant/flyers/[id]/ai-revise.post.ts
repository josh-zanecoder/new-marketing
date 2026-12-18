import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { EmailTemplateCategoryModel } from '@server/types/tenant/emailTemplateCategory.model'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import {
  deleteCustomMarketingTenantImages,
  downloadCustomMarketingObjectBuffer
} from '@server/services/customMarketingImageUpload.service'
import { resolveCustomMarketingTenantFolderName } from '@server/utils/customMarketing/resolveCustomMarketingTenantFolderName'
import {
  parseOptionalCategoryId,
  resolveCategoryObjectId
} from '@server/utils/emailTemplate/emailTemplateCategoryHelpers'
import { requireMarketingFlyersPermission } from '@server/utils/flyer/requireMarketingFlyersPermission'
import { requireTenantMarketingFlyers } from '@server/utils/requireTenantMarketingFlyers'
import { serializeFlyer } from '@server/utils/flyer/flyerSerialize'
import { uploadFlyerDataUrlToGcs } from '@server/utils/flyer/uploadFlyerFileToGcs'
import { hostedImageOwnershipFromAuth } from '@server/utils/hostedImage/hostedImageAccessFromAuth'
import { MARKETING_FLYERS_AI_REVISE_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'
import {
  AI_FLYER_CREATE_RATE_LIMIT_MESSAGE
} from '~~/shared/constants/aiFlyerCreateSecurity'
import {
  AI_FLYER_REVISE_NOT_AI_MESSAGE,
  AI_FLYER_REVISE_NOT_IMAGE_MESSAGE
} from '~~/shared/constants/aiFlyerReviseCopy'
import { FLYER_SOURCE_AI, parseFlyerSource } from '~~/shared/constants/flyerSource'
import { ACTIVE_FLYER_FILTER } from '~~/shared/utils/flyerActive'
import { buildAiFlyerRevisePrompt } from '~~/shared/utils/buildAiFlyerRevisePrompt'
import { parseAiFlyerBrandGuidelines } from '~~/shared/utils/parseAiFlyerBrandGuidelines'
import { validateAiFlyerCreateInput } from '~~/shared/utils/validateAiFlyerCreateInput'
import { isFlyerImageMime } from '~~/shared/utils/flyerUpload'
import { requireTenantAiFlyers } from '@server/utils/aiFlyer/requireTenantAiFlyers'
import { resolveTenantAiFlyerApiKey } from '@server/utils/aiFlyer/resolveTenantAiFlyerApiKey'
import {
  aiFlyerProviderErrorLogMessage,
  aiFlyerProviderErrorStatusCode,
  sanitizeAiFlyerProviderErrorForClient
} from '@server/utils/aiFlyer/sanitizeAiFlyerProviderError'
import { assertAiFlyerCreateContentLength } from '@server/utils/aiFlyer/assertAiFlyerCreateContentLength'
import { consumeAiFlyerCreateRateLimit } from '@server/utils/aiFlyer/consumeAiFlyerCreateRateLimit'
import {
  aiFlyerGeneratedDataUrl,
  type AiFlyerReferenceImage
} from '@server/utils/aiFlyer/aiFlyerGenerateTypes'
import { generateAiFlyerImage } from '@server/utils/aiFlyer/generateAiFlyerImage'
import { resolveAiFlyerRequestReferences } from '@server/utils/aiFlyer/resolveAiFlyerRequestReferences'
import { resolveAiFlyerComplianceStampPlan } from '@server/utils/aiFlyer/resolveAiFlyerComplianceStampPlan'
import { parseAiFlyerLogoPosition } from '~~/shared/constants/aiFlyerLogoPosition'
import { buildAiFlyerReferenceFromBuffer } from '@server/utils/aiFlyer/buildAiFlyerReferenceFromBuffer'
import {
  flyerApprovalApiPayload,
  flyerApprovalFieldsOnAiMutation
} from '@server/utils/flyer/flyerApproval'

/**
 * Tenant: revise an existing AI Marketing Flyer in place (new image + same Mongo id).
 */
export default defineEventHandler(async (event) => {
  await requireTenantMarketingFlyers(event)
  const { auth, registryDoc, dbName } = await requireTenantAiFlyers(event)
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_AI_REVISE_PERMISSION)

  assertAiFlyerCreateContentLength(event)

  const rate = consumeAiFlyerCreateRateLimit(dbName)
  if (!rate.allowed) {
    setHeader(event, 'Retry-After', String(rate.retryAfterSec))
    throw createError({
      statusCode: 429,
      message: AI_FLYER_CREATE_RATE_LIMIT_MESSAGE
    })
  }

  const rawId = getRouterParam(event, 'id')
  if (!rawId || !mongoose.isValidObjectId(rawId)) {
    throw createError({ statusCode: 400, message: 'Invalid flyer id' })
  }

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  if (!body || typeof body !== 'object') {
    throw createError({ statusCode: 400, message: 'Request body is required' })
  }

  const credentials = await resolveTenantAiFlyerApiKey(registryDoc)
  if (!credentials) {
    throw createError({
      statusCode: 400,
      message:
        'AI flyer provider or API key is not configured. Ask a superadmin to set them for this tenant.'
    })
  }

  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer, EmailTemplateCategory } = getTenantClientModels(conn)
  const flyerModel = Flyer as FlyerModel
  const categoryModel = EmailTemplateCategory as EmailTemplateCategoryModel

  const existing = await flyerModel.findOne({ _id: rawId, ...ACTIVE_FLYER_FILTER })
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Flyer not found' })
  }

  if (parseFlyerSource(existing.source) !== FLYER_SOURCE_AI) {
    throw createError({ statusCode: 400, message: AI_FLYER_REVISE_NOT_AI_MESSAGE })
  }

  const existingMime =
    typeof existing.contentType === 'string' ? existing.contentType.trim() : ''
  if (!isFlyerImageMime(existingMime)) {
    throw createError({ statusCode: 400, message: AI_FLYER_REVISE_NOT_IMAGE_MESSAGE })
  }

  const validated = validateAiFlyerCreateInput({
    flyerName: String(body.name ?? existing.name ?? ''),
    prompt: typeof body.prompt === 'string' ? body.prompt : '',
    apiKeyConfigured: true
  })
  if (!validated.ok) {
    throw createError({ statusCode: 400, message: validated.message })
  }
  const { name, prompt } = validated

  const objectPath =
    typeof existing.objectPath === 'string' ? existing.objectPath.trim() : ''
  if (!objectPath) {
    throw createError({ statusCode: 404, message: 'Flyer file is missing' })
  }

  const downloaded = await downloadCustomMarketingObjectBuffer(objectPath)
  const currentRef = buildAiFlyerReferenceFromBuffer({
    buffer: downloaded.buffer,
    mime: existingMime || downloaded.contentType || 'image/png',
    fileName:
      typeof existing.fileName === 'string' && existing.fileName.trim()
        ? existing.fileName.trim()
        : 'current-flyer.png'
  })

  const { images: extraReferences } = await resolveAiFlyerRequestReferences({
    body,
    Flyer: flyerModel,
    auth
  })

  const brandGuidelines = parseAiFlyerBrandGuidelines(registryDoc.aiFlyerBrandGuidelines)
  const stampPlan = await resolveAiFlyerComplianceStampPlan({
    guidelines: brandGuidelines,
    allowComplianceAssets: registryDoc.allowTenantAiFlyerComplianceAssets,
    prompt,
    previousLogoPosition: parseAiFlyerLogoPosition(existing.aiLogoPosition)
  })
  const generateReferenceImages: AiFlyerReferenceImage[] = [
    ...stampPlan.brandAssetRefs,
    stampPlan.prepareCurrentFlyerReference(currentRef),
    ...extraReferences
  ]

  const fullPrompt = buildAiFlyerRevisePrompt({
    userPrompt: prompt,
    flyerName: name,
    brandGuidelines,
    reservedZones: stampPlan.reservedZones
  })

  let generated
  try {
    generated = await generateAiFlyerImage({
      provider: credentials.provider,
      apiKey: credentials.apiKey,
      model: credentials.model,
      openAiBaseUrl: credentials.openAiBaseUrl,
      prompt: fullPrompt,
      referenceImages: generateReferenceImages
    })
  } catch (error) {
    console.error('[aiFlyerRevise] provider failed', {
      provider: credentials.provider,
      model: credentials.model,
      dbName,
      flyerId: rawId,
      error: aiFlyerProviderErrorLogMessage(error)
    })
    throw createError({
      statusCode: aiFlyerProviderErrorStatusCode(error),
      message: sanitizeAiFlyerProviderErrorForClient(error)
    })
  }
  generated = stampPlan.finalize(generated)

  const categoryIdRaw = parseOptionalCategoryId(body.categoryId)
  const categoryObjectId = await resolveCategoryObjectId(categoryModel, categoryIdRaw)
  let categoryName: string | null = null
  if (categoryObjectId) {
    const category = await categoryModel.findById(categoryObjectId).select('name').lean()
    categoryName = category?.name ?? null
  } else if (existing.categoryId) {
    const category = await categoryModel.findById(existing.categoryId).select('name').lean()
    categoryName = category?.name ?? null
  }

  const tenantName = await resolveCustomMarketingTenantFolderName(auth)
  const ownership = hostedImageOwnershipFromAuth(auth)
  const dataUrl = aiFlyerGeneratedDataUrl(generated)
  const uploaded = await uploadFlyerDataUrlToGcs({
    tenantName,
    dataUrl,
    ownership
  })

  const previousObjectPath = objectPath
  existing.name = name
  existing.categoryId = categoryObjectId ?? existing.categoryId ?? null
  existing.imageUrl = uploaded.url
  existing.objectPath = uploaded.objectPath
  existing.fileName = uploaded.objectPath.split('/').pop() || `${name}.png`
  existing.contentType = uploaded.contentType
  existing.size = uploaded.size
  existing.source = FLYER_SOURCE_AI
  existing.aiLogoPosition = stampPlan.logoPosition
  const approvalPatch = flyerApprovalFieldsOnAiMutation(auth)
  for (const [key, value] of Object.entries(approvalPatch)) {
    ;(existing as Record<string, unknown>)[key] = value
  }
  await existing.save()

  if (previousObjectPath && previousObjectPath !== uploaded.objectPath) {
    try {
      await deleteCustomMarketingTenantImages(tenantName, [previousObjectPath], ownership)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      console.error('[aiFlyerRevise] previous object cleanup failed', {
        flyerId: rawId,
        previousObjectPath,
        error: message
      })
    }
  }

  const approval = flyerApprovalApiPayload(existing, auth)

  return {
    ok: true,
    flyer: {
      ...serializeFlyer(existing, categoryName),
      ...(approval ?? {})
    },
    provider: generated.provider,
    model: generated.model
  }
})
