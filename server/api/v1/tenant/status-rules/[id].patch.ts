import mongoose from 'mongoose'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { tenantCreatedByFromAuth } from '@server/tenant/registry-auth'
import type {
  CampaignStatusRuleLean,
  CampaignStatusRuleModel
} from '@server/types/tenant/campaignStatusRule.model'
import { requireTenantStatusCampaignRules } from '@server/utils/requireTenantStatusCampaignRules'
import {
  prepareEnrollCampaign,
  statusRuleToResponse,
  statusRuleVisibilityFilter,
  visibleCampaignIds
} from '@server/utils/campaignStatusRules/statusRuleApi'
import { reconcileStatusRulesForConnection } from '@server/services/campaignStatusRules.service'
import { parseStatusRuleInput } from '~~/shared/campaignStatusRules'

/**
 * Update a rule. A body with only `enabled` starts (true) or pauses (false) it. Turning a rule ON (or editing an ON
 * rule) restarts its clock: only statuses entered after that moment enroll.
 */
export default defineEventHandler(async (event) => {
  const { auth } = await requireTenantStatusCampaignRules(event)
  const id = getRouterParam(event, 'id') ?? ''
  if (!mongoose.isValidObjectId(id)) throw createError({ statusCode: 400, message: 'Invalid rule id' })

  const body = (await readBody(event)) as Record<string, unknown> | null
  const conn = await getTenantConnectionFromEvent(event)
  const { CampaignStatusRule } = getTenantClientModels(conn)
  const Rule = CampaignStatusRule as CampaignStatusRuleModel

  const existing = await Rule.findOne({ $and: [{ _id: id }, statusRuleVisibilityFilter(auth)] }).lean<CampaignStatusRuleLean | null>()
  if (!existing) throw createError({ statusCode: 404, message: 'Rule not found' })

  const onlyToggle =
    body && typeof body === 'object' && typeof body.enabled === 'boolean' && Object.keys(body).length === 1
  const set: Record<string, unknown> = { updatedBy: tenantCreatedByFromAuth(auth) }
  let enabled: boolean

  if (onlyToggle) {
    enabled = body!.enabled === true
    set.enabled = enabled
    if (enabled && existing.enabled !== true) {
      set.enabledAt = new Date()
      if (existing.kind === 'enroll') await prepareEnrollCampaign(conn, String(existing.campaignId), auth)
    }
  } else {
    const parsed = parseStatusRuleInput({ ...body, kind: existing.kind })
    if (!parsed.ok) throw createError({ statusCode: 400, message: parsed.message })
    const input = parsed.value
    let campaignIds = input.campaignIds
    if (input.kind === 'enroll') {
      await prepareEnrollCampaign(conn, input.campaignId, auth)
    } else if (input.campaignScope === 'selected') {
      campaignIds = await visibleCampaignIds(conn, input.campaignIds, auth)
      if (!campaignIds.length) {
        throw createError({ statusCode: 400, message: 'Pick at least one campaign you can access' })
      }
    }
    enabled = input.enabled
    Object.assign(set, {
      name: input.name,
      statuses: input.statuses,
      campaignId: input.campaignId,
      campaignScope: input.campaignScope,
      campaignIds,
      includeExisting: input.includeExisting,
      enabled,
      lastError: ''
    })
    // Changed statuses/target/audience: only statuses entered from now on count.
    if (enabled) set.enabledAt = new Date()
  }

  const updated = await Rule.findOneAndUpdate({ _id: id }, { $set: set }, { new: true }).lean<CampaignStatusRuleLean | null>()
  if (!updated) throw createError({ statusCode: 404, message: 'Rule not found' })

  if (enabled) {
    try {
      await reconcileStatusRulesForConnection(conn)
    } catch (err) {
      console.error('[StatusRules] reconcile after update failed', err)
    }
  }
  return { ok: true, rule: statusRuleToResponse(updated) }
})
