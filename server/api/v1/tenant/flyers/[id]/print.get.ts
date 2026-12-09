import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { parseFlyerAeRevisionParam } from '@server/utils/flyer/parseFlyerAeRevisionParam'
import { requireMarketingFlyersPermission } from '@server/utils/flyer/requireMarketingFlyersPermission'
import { respondWithFlyerPrint } from '@server/utils/flyer/respondWithFlyerPrint'
import { requireTenantMarketingFlyers } from '@server/utils/requireTenantMarketingFlyers'
import { FLYER_AE_REVISION_PARAM } from '~~/shared/constants/flyerAeRevision'
import { resolveFlyerPrintPermission } from '~~/shared/utils/resolveFlyerPrintPermission'

/**
 * Print-ready flyer: the version's AE info stamped onto a copy. "Whoever prints it" versions
 * use the session user; other versions use the values saved with them.
 * `?revision=n` picks a saved version; `?revision=0` is the Original (both need the edit permission).
 */
export default defineEventHandler(async (event) => {
  await requireTenantMarketingFlyers(event)
  const revision = parseFlyerAeRevisionParam(getQuery(event)[FLYER_AE_REVISION_PARAM])
  requireMarketingFlyersPermission(event, resolveFlyerPrintPermission(revision))

  const conn = await getTenantConnectionFromEvent(event)
  const { Flyer } = getTenantClientModels(conn)
  return respondWithFlyerPrint(event, {
    Flyer,
    revision,
    auth: event.context.auth
  })
})
