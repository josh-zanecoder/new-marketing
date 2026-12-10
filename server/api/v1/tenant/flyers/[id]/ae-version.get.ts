import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { FlyerModel } from '@server/types/tenant/flyer.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { loadFlyerAeVersion } from '@server/utils/flyer/loadFlyerAeVersion'
import { parseFlyerAeRevisionParam } from '@server/utils/flyer/parseFlyerAeRevisionParam'
import { requireMarketingFlyersPermission } from '@server/utils/flyer/requireMarketingFlyersPermission'
import { requireTenantMarketingFlyers } from '@server/utils/requireTenantMarketingFlyers'
import { FLYER_AE_REVISION_PARAM } from '~~/shared/constants/flyerAeRevision'
import { MARKETING_FLYERS_EDIT_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'

/**
 * Layout + whose info of a saved version, for starting the AE editor from it.
 * `?revision=n` picks the version (0 = Original, empty); omitted = the version in use.
 */
export default defineEventHandler(async (event) => {
  await requireTenantMarketingFlyers(event)
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_EDIT_PERMISSION)

  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer } = getTenantClientModels(conn)
  return loadFlyerAeVersion(
    Flyer as FlyerModel,
    getRouterParam(event, 'id'),
    parseFlyerAeRevisionParam(getQuery(event)[FLYER_AE_REVISION_PARAM])
  )
})
