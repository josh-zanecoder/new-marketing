import mongoose from 'mongoose'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { tenantCreatedByFromAuth } from '@server/tenant/registry-auth'
import type {
  CampaignStatusRuleLean,
  CampaignStatusRuleModel
} from '@server/types/tenant/campaignStatusRule.model'
import { requireTenantStatusCampaignRules } from '@server/utils/requireTenantStatusCampaignRules'
import { toEngineStatusRule } from '@server/utils/campaignStatusRules/statusRuleLoader'
import {
  assertNoStatusRuleConflict,
  prepareEnrollCampaign,
  runRuleAfterSave,
  statusRuleToResponse,
  statusRuleVisibilityFilter,
  visibleCampaignIds
} from '@server/utils/campaignStatusRules/statusRuleApi'
import { describeStatusRuleEdit } from '@server/utils/campaignStatusRules/ruleEdit'
import { parseStatusRuleInput } from '~~/shared/campaignStatusRules'

/**
 * Update a rule. A body with only `enabled` starts (true) or pauses (false) it. Turning a rule ON
 * restarts its clock (only statuses entered after that moment enroll). Editing a rule that is
 * already ON only restarts the clock when what it matches changed (statuses, campaign, or the
 * include-existing choice); a rename or an owner-scope tweak leaves its history alone.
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
      await assertNoStatusRuleConflict(conn, { ...toEngineStatusRule(existing), enabled: true })
    }
  } else {
    const parsed = parseStatusRuleInput({ ...body, kind: existing.kind })
    if (!parsed.ok) throw createError({ statusCode: 400, message: parsed.message })
    const input = parsed.value
    let campaignIds = input.campaignIds
    const edit = describeStatusRuleEdit(existing, input)
    if (input.kind === 'enroll') {
      // A rename must not be refused because its campaign was sent meanwhile: only check the
      // campaign when it changed or the rule is being switched on.
      if (edit.campaignChanged || edit.switchedOn) {
        await prepareEnrollCampaign(conn, input.campaignId, auth)
      }
    } else if (input.campaignScope === 'selected') {
      campaignIds = await visibleCampaignIds(conn, input.campaignIds, auth)
      if (!campaignIds.length) {
        throw createError({ statusCode: 400, message: 'Pick at least one campaign you can access' })
      }
    }
    enabled = input.enabled
    // A rename of a rule that is already running must never be refused; check again only when the
    // rule is switched on or what it matches / which campaigns it touches changed.
    const sameIds = (a: readonly string[] | undefined, b: readonly string[]) =>
      [...new Set((a ?? []).map(String))].sort().join(',') === [...new Set(b)].sort().join(',')
    const targetChanged =
      edit.restartClock ||
      (existing.campaignScope === 'selected' ? 'selected' : 'all') !== input.campaignScope ||
      !sameIds(existing.campaignIds, campaignIds)
    if (enabled && targetChanged) {
      await assertNoStatusRuleConflict(conn, {
        id,
        kind: input.kind,
        enabled,
        statuses: input.statuses,
        campaignId: input.campaignId,
        campaignScope: input.campaignScope,
        campaignIds,
        contactOwnerEmails: (existing.contactOwnerEmails ?? []).map(String)
      })
    }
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
    // Changed statuses/target/audience (or switched on): only statuses entered from now on count.
    if (edit.restartClock) set.enabledAt = new Date()
  }

  const updated = await Rule.findOneAndUpdate({ _id: id }, { $set: set }, { new: true }).lean<CampaignStatusRuleLean | null>()
  if (!updated) throw createError({ statusCode: 404, message: 'Rule not found' })

  if (!enabled) return { ok: true, rule: statusRuleToResponse(updated) }
  const { rule, warning } = await runRuleAfterSave(conn, id, updated)
  return { ok: true, rule: statusRuleToResponse(rule), ...(warning ? { warning } : {}) }
})
