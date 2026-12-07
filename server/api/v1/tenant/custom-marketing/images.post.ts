import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { uploadCustomMarketingImageDataUrlToGcs } from '@server/services/customMarketingImageUpload.service'
import { resolveCustomMarketingTenantFolderName } from '@server/utils/customMarketing/resolveCustomMarketingTenantFolderName'
import { hostedImageOwnershipFromAuth } from '@server/utils/hostedImage/hostedImageAccessFromAuth'
import { requireTenantCustomMarketing } from '@server/utils/requireTenantCustomMarketing'
import { CUSTOM_MARKETING_COMPRESSED_IMAGE_MAX_BYTES } from '~~/shared/customMarketingEmailSize'
import {
  CUSTOM_MARKETING_GCS_NO_LIST_FOLDER,
  parseCustomMarketingImageDataUrl
} from '~~/shared/customMarketingHostedImages'

export default defineEventHandler(async (event) => {
  // Dedicated Custom Marketing image API only — do not gate shared campaigns/templates/images.
  const { auth } = await requireTenantCustomMarketing(event)
  await getTenantConnectionFromEvent(event)

  const body = (await readBody(event).catch(() => null)) as {
    dataUrl?: string
    recipientListId?: string
  } | null

  const dataUrl = typeof body?.dataUrl === 'string' ? body.dataUrl.trim() : ''
  const recipientListId =
    typeof body?.recipientListId === 'string' && body.recipientListId.trim()
      ? body.recipientListId.trim()
      : CUSTOM_MARKETING_GCS_NO_LIST_FOLDER

  if (!dataUrl) {
    throw createError({ statusCode: 400, message: 'dataUrl is required' })
  }

  const parsed = parseCustomMarketingImageDataUrl(dataUrl)
  if (!parsed) {
    throw createError({ statusCode: 400, message: 'Invalid image data URL.' })
  }

  const approxBytes = Math.floor((parsed.base64.length * 3) / 4)
  if (approxBytes > CUSTOM_MARKETING_COMPRESSED_IMAGE_MAX_BYTES * 2) {
    throw createError({
      statusCode: 400,
      message: 'Image is too large. Compress or use a smaller photo.'
    })
  }

  const tenantName = await resolveCustomMarketingTenantFolderName(auth)
  const uploaded = await uploadCustomMarketingImageDataUrlToGcs({
    tenantName,
    recipientListId,
    dataUrl,
    ownership: hostedImageOwnershipFromAuth(auth)
  })

  return { ok: true, url: uploaded.url, objectPath: uploaded.objectPath }
})
