import { listFlyerAeDirectory } from '@server/utils/flyer/queryFlyerAeDirectory'
import { requireMarketingFlyersPermission } from '@server/utils/flyer/requireMarketingFlyersPermission'
import { resolveFlyerAeValuesFromAuth } from '@server/utils/flyer/resolveFlyerAeValues'
import { requireTenantMarketingFlyers } from '@server/utils/requireTenantMarketingFlyers'
import { MARKETING_FLYERS_EDIT_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'
import type { FlyerAeDirectoryResponse } from '~~/shared/types/flyerAePrint'

/** Print dialog data: my own values + AEs from the CRM handoff (`aes` claim). */
export default defineEventHandler(async (event): Promise<FlyerAeDirectoryResponse> => {
  await requireTenantMarketingFlyers(event)
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_EDIT_PERMISSION)

  const auth = event.context.auth

  setHeader(event, 'Cache-Control', 'private, no-store')
  return {
    self: resolveFlyerAeValuesFromAuth(auth),
    aes: listFlyerAeDirectory(auth)
  }
})
