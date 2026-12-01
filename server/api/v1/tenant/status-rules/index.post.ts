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
  statusRuleContactOwnerScope,
  statusRuleToResponse,
  visibleCampaignIds
} from '@server/utils/campaignStatusRules/statusRuleApi'
import { reconcileStatusRulesForConnection } from '@server/services/campaignStatusRules.service'
import { parseStatusRuleInput } from '~~/shared/campaignStatusRules'

/** Create a status rule. A rule created ON starts from "now": only later status entries enroll. */
export default defineEventHandler(async (event) => {
  const { auth } = await requireTenantStatusCampaignRules(event)
  const parsed = parseStatusRuleInput(await readBody(event))
  if (!parsed.ok) throw createError({ statusCode: 400, message: parsed.message })
  const input = parsed.value

  const conn = await getTenantConnectionFromEvent(event)
  const { CampaignStatusRule } = getTenantClientModels(conn)

  let campaignIds = input.campaignIds
  if (input.kind === 'enroll') {
    await prepareEnrollCampaign(conn, input.campaignId, auth)
  } else if (input.campaignScope === 'selected') {
    campaignIds = await visibleCampaignIds(conn, input.campaignIds, auth)
    if (!campaignIds.length) {
      throw createError({ statusCode: 400, message: 'Pick at least one campaign you can access' })
    }
  }

  const me = tenantCreatedByFromAuth(auth)
  const doc = await (CampaignStatusRule as CampaignStatusRuleModel).create({
    name: input.name,
    kind: input.kind,
    enabled: input.enabled,
    statuses: input.statuses,
    campaignId: input.campaignId,
    campaignScope: input.campaignScope,
    campaignIds,
    includeExisting: input.includeExisting,
    enabledAt: input.enabled ? new Date() : null,
    contactOwnerEmails: statusRuleContactOwnerScope(auth),
    createdBy: me,
    updatedBy: me
  })

  if (input.enabled) {
    try {
      await reconcileStatusRulesForConnection(conn)
    } catch (err) {
      console.error('[StatusRules] reconcile after create failed', err)
    }
  }
  return { ok: true, rule: statusRuleToResponse(doc.toObject() as CampaignStatusRuleLean) }
})
