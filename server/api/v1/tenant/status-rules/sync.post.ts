import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { requireTenantStatusCampaignRules } from '@server/utils/requireTenantStatusCampaignRules'
import { reconcileStatusRulesForConnection } from '@server/services/campaignStatusRules.service'

/** "Sync now": re-check every rule against the latest synced statuses. Safe to repeat. */
export default defineEventHandler(async (event) => {
  await requireTenantStatusCampaignRules(event)
  const conn = await getTenantConnectionFromEvent(event)
  const result = await reconcileStatusRulesForConnection(conn)
  return { ok: true, ...result }
})
