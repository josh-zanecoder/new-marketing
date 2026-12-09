import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { loadActiveFlyerBinary } from '@server/utils/flyer/loadActiveFlyerBinary'
import { requireMarketingFlyersPermission } from '@server/utils/flyer/requireMarketingFlyersPermission'
import { requireTenantMarketingFlyers } from '@server/utils/requireTenantMarketingFlyers'
import { MARKETING_FLYERS_READ_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'
import { buildInlineContentDisposition } from '~~/shared/utils/buildInlineContentDisposition'

/** Stream the original flyer binary (same-origin) for thumbnails and the AE editor. */
export default defineEventHandler(async (event) => {
  await requireTenantMarketingFlyers(event)
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_READ_PERMISSION)

  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer } = getTenantClientModels(conn)
  const { buffer, contentType, fileName } = await loadActiveFlyerBinary(
    Flyer as FlyerModel,
    getRouterParam(event, 'id')
  )

  setHeader(event, 'Content-Type', contentType)
  setHeader(event, 'Content-Disposition', buildInlineContentDisposition(fileName))
  setHeader(event, 'Cache-Control', 'private, max-age=300')
  return buffer
})
