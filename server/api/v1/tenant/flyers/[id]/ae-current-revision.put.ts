import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { requireMarketingFlyersPermission } from '@server/utils/flyer/requireMarketingFlyersPermission'
import { setFlyerAeCurrentRevision } from '@server/utils/flyer/setFlyerAeCurrentRevision'
import { requireTenantMarketingFlyers } from '@server/utils/requireTenantMarketingFlyers'
import { FLYER_AE_REVISION_PARAM } from '~~/shared/constants/flyerAeRevision'
import { MARKETING_FLYERS_EDIT_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'

/** Choose which version Print / View use. Body: `{ revision }` (0 = Original). */
export default defineEventHandler(async (event) => {
  await requireTenantMarketingFlyers(event)
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_EDIT_PERMISSION)

  const body = (await readBody(event).catch(() => null)) as Record<string, unknown> | null
  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer } = getTenantClientModels(conn)
  const versionState = await setFlyerAeCurrentRevision(
    Flyer as FlyerModel,
    getRouterParam(event, 'id'),
    body?.[FLYER_AE_REVISION_PARAM]
  )

  return { ok: true, ...versionState }
})
