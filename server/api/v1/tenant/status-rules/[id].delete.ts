import mongoose from 'mongoose'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { CampaignStatusRuleModel } from '@server/types/tenant/campaignStatusRule.model'
import { requireTenantStatusCampaignRules } from '@server/utils/requireTenantStatusCampaignRules'
import { statusRuleVisibilityFilter } from '@server/utils/campaignStatusRules/statusRuleApi'

/** Delete a rule. People already queued or sent stay as they are. */
export default defineEventHandler(async (event) => {
  const { auth } = await requireTenantStatusCampaignRules(event)
  const id = getRouterParam(event, 'id') ?? ''
  if (!mongoose.isValidObjectId(id)) throw createError({ statusCode: 400, message: 'Invalid rule id' })

  const conn = await getTenantConnectionFromEvent(event)
  const { CampaignStatusRule } = getTenantClientModels(conn)
  const res = await (CampaignStatusRule as CampaignStatusRuleModel).deleteOne({
    $and: [{ _id: id }, statusRuleVisibilityFilter(auth)]
  })
  if (!res.deletedCount) throw createError({ statusCode: 404, message: 'Rule not found' })
  return { ok: true }
})
