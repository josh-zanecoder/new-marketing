import type { Connection } from 'mongoose'
import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { tenantCreatedByFromAuth } from '@server/tenant/registry-auth'
import type { CampaignLean, CampaignModel } from '@server/types/tenant/campaign.model'
import { reconcileStatusRulesForConnection } from '@server/services/campaignStatusRules.service'
import type {
  CampaignStatusRuleLean,
  CampaignStatusRuleModel
} from '@server/types/tenant/campaignStatusRule.model'
import { marketingAudienceOwnerEmailsFromAuth } from '@server/utils/auth/marketingAudienceFromAuth'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import {
  findStatusRuleConflict,
  statusRuleCampaignBlockReason,
  type StatusRuleConflictCandidate
} from '~~/shared/campaignStatusRules'
import { loadEnabledStatusRules } from '@server/utils/campaignStatusRules/statusRuleLoader'

/**
 * Rules a session may see/change: tenant-wide sessions see all; an owner-scoped session (a loan
 * officer limited to their own contacts) only sees the rules they created.
 */
export function statusRuleVisibilityFilter(auth: unknown): Record<string, unknown> {
  const owners = marketingAudienceOwnerEmailsFromAuth(auth)
  if (owners === null) return {}
  const me = tenantCreatedByFromAuth(auth)
  if (me && owners.length) {
    return {
      $or: [
        { createdBy: me },
        { createdBy: { $in: ['', null] }, contactOwnerEmails: { $in: owners } }
      ]
    }
  }
  if (me) return { createdBy: me }
  if (owners.length) return { contactOwnerEmails: { $in: owners } }
  return { _id: { $in: [] } }
}

/** Contact-owner emails a new rule is limited to; empty = every contact (tenant-wide session). */
export function statusRuleContactOwnerScope(auth: unknown): string[] {
  return marketingAudienceOwnerEmailsFromAuth(auth) ?? []
}

export function statusRuleToResponse(doc: CampaignStatusRuleLean) {
  return {
    id: String(doc._id),
    name: doc.name,
    kind: doc.kind,
    enabled: doc.enabled === true,
    statuses: doc.statuses ?? [],
    campaignId: doc.campaignId ?? '',
    campaignScope: doc.campaignScope === 'selected' ? 'selected' : 'all',
    campaignIds: doc.campaignIds ?? [],
    includeExisting: doc.includeExisting === true,
    enabledAt: doc.enabledAt ? new Date(doc.enabledAt).toISOString() : null,
    lastRunAt: doc.lastRunAt ? new Date(doc.lastRunAt).toISOString() : null,
    lastError: doc.lastError ?? '',
    totalEnrolled: doc.totalEnrolled ?? 0,
    totalRemoved: doc.totalRemoved ?? 0,
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null
  }
}

export const STATUS_RULE_FIRST_RUN_WARNING =
  'The rule was saved, but its first run hit a problem. It will be retried automatically in a few minutes.'

/**
 * Runs just this rule right after it was saved, then re-reads it so the response carries the
 * fresh counters and any error. A failure never loses the save: it comes back as `warning` so the
 * page can tell the owner instead of claiming everything worked.
 */
export async function runRuleAfterSave(
  conn: Connection,
  ruleId: string,
  saved: CampaignStatusRuleLean
): Promise<{ rule: CampaignStatusRuleLean; warning?: string }> {
  let warning: string | undefined
  try {
    const res = await reconcileStatusRulesForConnection(conn, { ruleIds: [ruleId] })
    if (res.failed > 0) warning = STATUS_RULE_FIRST_RUN_WARNING
  } catch (err) {
    console.error('[StatusRules] first run after save failed', err)
    warning = STATUS_RULE_FIRST_RUN_WARNING
  }
  let rule = saved
  try {
    const { CampaignStatusRule } = getTenantClientModels(conn)
    const fresh = await (CampaignStatusRule as CampaignStatusRuleModel)
      .findById(ruleId)
      .lean<CampaignStatusRuleLean | null>()
    if (fresh) rule = fresh
  } catch {
    // Keep the saved copy; the list reloads the real values anyway.
  }
  return { rule, warning }
}

/**
 * Makes sure the campaign an enroll rule feeds can receive people: visible to the caller, still a
 * Draft, and using hand-picked recipients. A rule never sends, so the template, sender and
 * approval are not checked here; they are checked when the owner sends the campaign.
 */
export async function prepareEnrollCampaign(
  conn: Connection,
  campaignId: string,
  auth: unknown
): Promise<void> {
  if (!mongoose.isValidObjectId(campaignId)) {
    throw createError({ statusCode: 400, message: 'Pick the campaign contacts should be added to' })
  }
  const { Campaign } = getTenantClientModels(conn)
  const campaign = await (Campaign as CampaignModel)
    .findOne(mergeTenantOwnerEmailScopeFilter({ _id: campaignId }, auth))
    .select('status recipientsType recipientsListId liveListAudience')
    .lean<Pick<
      CampaignLean,
      'status' | 'recipientsType' | 'recipientsListId' | 'liveListAudience'
    > | null>()
  if (!campaign) throw createError({ statusCode: 404, message: 'Campaign not found' })
  const blocked = statusRuleCampaignBlockReason(campaign)
  if (blocked) throw createError({ statusCode: 400, message: blocked })
}

/**
 * Refuses a rule that could never do anything next to another running rule (see
 * `findStatusRuleConflict`), with a message that names the other rule. Only checked for a rule that
 * is, or is being turned, ON: a paused rule does nothing, so it can be saved freely.
 */
export async function assertNoStatusRuleConflict(
  conn: Connection,
  candidate: StatusRuleConflictCandidate
): Promise<void> {
  if (!candidate.enabled) return
  const conflict = findStatusRuleConflict(candidate, await loadEnabledStatusRules(conn))
  if (conflict) throw createError({ statusCode: 409, message: conflict.message })
}

/** Keeps only campaign ids the caller can see (used for an exclude rule's "selected" scope). */
export async function visibleCampaignIds(
  conn: Connection,
  ids: readonly string[],
  auth: unknown
): Promise<string[]> {
  const valid = ids.filter((id) => mongoose.isValidObjectId(id))
  if (!valid.length) return []
  const { Campaign } = getTenantClientModels(conn)
  const rows = await (Campaign as CampaignModel)
    .find(
      mergeTenantOwnerEmailScopeFilter(
        { _id: { $in: valid.map((id) => new mongoose.Types.ObjectId(id)) } },
        auth
      )
    )
    .select('_id')
    .lean<Array<Pick<CampaignLean, '_id'>>>()
  return rows.map((r) => String(r._id))
}
