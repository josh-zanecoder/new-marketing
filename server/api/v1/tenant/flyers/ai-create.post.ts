import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { EmailTemplateCategoryModel } from '@server/types/tenant/emailTemplateCategory.model'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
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
import { MARKETING_FLYERS_AI_CREATE_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'
import {
  AI_FLYER_CREATE_RATE_LIMIT_MESSAGE
} from '~~/shared/constants/aiFlyerCreateSecurity'
import { buildAiFlyerGeneratePrompt } from '~~/shared/utils/buildAiFlyerGeneratePrompt'
import { parseAiFlyerBrandGuidelines } from '~~/shared/utils/parseAiFlyerBrandGuidelines'
import { validateAiFlyerCreateInput } from '~~/shared/utils/validateAiFlyerCreateInput'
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
import { aiFlyerGeneratedPdfDataUrl } from '@server/utils/aiFlyer/aiFlyerGeneratedPdfDataUrl'
import { generateAiFlyerImage } from '@server/utils/aiFlyer/generateAiFlyerImage'
import { resolveAiFlyerRequestReferences } from '@server/utils/aiFlyer/resolveAiFlyerRequestReferences'
import { resolveAiFlyerComplianceStampPlan } from '@server/utils/aiFlyer/resolveAiFlyerComplianceStampPlan'
import { FLYER_SOURCE_AI } from '~~/shared/constants/flyerSource'
import {
  flyerApprovalApiPayload,
  flyerApprovalFieldsOnAiMutation
} from '@server/utils/flyer/flyerApproval'
import {
  AI_FLYER_OUTPUT_FORMAT_BODY_KEY,
  AI_FLYER_OUTPUT_FORMAT_PDF,
  parseAiFlyerOutputFormat
} from '~~/shared/constants/aiFlyerOutputFormat'

/**
 * Tenant: generate a Marketing Flyer image with the tenant's configured provider.
 * Not public — requires tenant auth, Marketing Flyers + AI flyers flags, and add permission.
 */
export default defineEventHandler(async (event) => {
  await requireTenantMarketingFlyers(event)
  const { auth, registryDoc, dbName } = await requireTenantAiFlyers(event)
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_AI_CREATE_PERMISSION)

  assertAiFlyerCreateContentLength(event)

  const rate = consumeAiFlyerCreateRateLimit(dbName)
  if (!rate.allowed) {
    setHeader(event, 'Retry-After', String(rate.retryAfterSec))
    throw createError({
      statusCode: 429,
      message: AI_FLYER_CREATE_RATE_LIMIT_MESSAGE
    })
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

  const validated = validateAiFlyerCreateInput({
    flyerName: String(body.name ?? ''),
    prompt: typeof body.prompt === 'string' ? body.prompt : '',
    apiKeyConfigured: true
  })
  if (!validated.ok) {
    throw createError({ statusCode: 400, message: validated.message })
  }
  const { name, prompt } = validated

  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer, EmailTemplateCategory } = getTenantClientModels(conn)
  const flyerModel = Flyer as FlyerModel
  const categoryModel = EmailTemplateCategory as EmailTemplateCategoryModel

  const { images: referenceImages, fileNames: referenceFileNames } =
    await resolveAiFlyerRequestReferences({ body, Flyer: flyerModel, auth })

  const brandGuidelines = parseAiFlyerBrandGuidelines(registryDoc.aiFlyerBrandGuidelines)
  const stampPlan = await resolveAiFlyerComplianceStampPlan({
    guidelines: brandGuidelines,
    allowComplianceAssets: registryDoc.allowTenantAiFlyerComplianceAssets,
    prompt
  })
  const generateReferenceImages: AiFlyerReferenceImage[] = [
    ...stampPlan.brandAssetRefs,
    ...referenceImages
  ]

  const fullPrompt = buildAiFlyerGeneratePrompt({
    userPrompt: prompt,
    flyerName: name,
    brandGuidelines,
    referenceFileNames,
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
    console.error('[aiFlyerGenerate] provider failed', {
      provider: credentials.provider,
      model: credentials.model,
      dbName,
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
  }

  const tenantName = await resolveCustomMarketingTenantFolderName(auth)
  const outputFormat = parseAiFlyerOutputFormat(body[AI_FLYER_OUTPUT_FORMAT_BODY_KEY])
  const dataUrl =
    outputFormat === AI_FLYER_OUTPUT_FORMAT_PDF
      ? aiFlyerGeneratedPdfDataUrl(generated)
      : aiFlyerGeneratedDataUrl(generated)
  const uploaded = await uploadFlyerDataUrlToGcs({
    tenantName,
    dataUrl,
    ownership: hostedImageOwnershipFromAuth(auth)
  })

  const doc = await flyerModel.create({
    name,
    categoryId: categoryObjectId ?? null,
    imageUrl: uploaded.url,
    objectPath: uploaded.objectPath,
    fileName: uploaded.objectPath.split('/').pop() || `${name}.${outputFormat === AI_FLYER_OUTPUT_FORMAT_PDF ? 'pdf' : 'png'}`,
    contentType: uploaded.contentType,
    size: uploaded.size,
    source: FLYER_SOURCE_AI,
    aiLogoPosition: stampPlan.logoPosition,
    ...flyerApprovalFieldsOnAiMutation(auth)
  })

  const approval = flyerApprovalApiPayload(doc, auth)

  return {
    ok: true,
    flyer: {
      ...serializeFlyer(doc, categoryName),
      ...(approval ?? {})
    },
    provider: generated.provider,
    model: generated.model
  }
})
