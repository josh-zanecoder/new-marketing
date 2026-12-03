import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { listFlyerAeDirectory } from '@server/utils/flyer/queryFlyerAeDirectory'
import { requireMarketingFlyersPermission } from '@server/utils/flyer/requireMarketingFlyersPermission'
import { resolveFlyerAeValuesFromAuth } from '@server/utils/flyer/resolveFlyerAeValues'
import { requireTenantMarketingFlyers } from '@server/utils/requireTenantMarketingFlyers'
import { MARKETING_FLYERS_EDIT_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'
import type { FlyerAeDirectoryResponse } from '~~/shared/types/flyerAePrint'

/** Print dialog data: my own values + AEs (contact owners) within my contact scope. */
export default defineEventHandler(async (event): Promise<FlyerAeDirectoryResponse> => {
  await requireTenantMarketingFlyers(event)
  requireMarketingFlyersPermission(event, MARKETING_FLYERS_EDIT_PERMISSION)

  const conn = await getTenantConnectionFromEvent(event)
  const { Contact } = getTenantClientModels(conn)
  const auth = event.context.auth

  setHeader(event, 'Cache-Control', 'private, no-store')
  return {
    self: resolveFlyerAeValuesFromAuth(auth),
    aes: await listFlyerAeDirectory(Contact, auth)
  }
})
