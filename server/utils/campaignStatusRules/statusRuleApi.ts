import type { Connection } from 'mongoose'
import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { tenantCreatedByFromAuth } from '@server/tenant/registry-auth'
import type { CampaignLean, CampaignModel } from '@server/types/tenant/campaign.model'
import type { CampaignStatusRuleLean } from '@server/types/tenant/campaignStatusRule.model'
import { marketingAudienceOwnerEmailsFromAuth } from '@server/utils/auth/marketingAudienceFromAuth'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { assertCampaignEmailTemplateApprovedForSend } from '@server/utils/emailTemplate/assertCampaignEmailTemplateApprovedForSend'
import {
  inspectCampaignUnsubscribeSecondCheck,
  persistCampaignTemplateHtmlAfterUnsubscribeCheck
} from '@server/utils/emailTemplate/applyCampaignUnsubscribeSecondCheck'
import { STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES } from '~~/shared/campaignStatusRules'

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
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : null,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : null
  }
}

/**
 * Makes sure the campaign an enroll rule feeds can actually send, the same way a manual send does:
 * visible to the caller, has a template and sender, not scheduled, template approved, and the
 * unsubscribe footer present (appended automatically, as a scheduled send does).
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
    .lean<CampaignLean | null>()
  if (!campaign) throw createError({ statusCode: 404, message: 'Campaign not found' })
  if (campaign.status === 'Scheduled') {
    throw createError({
      statusCode: 400,
      message: 'This campaign is scheduled. Unschedule it before using it in a rule.'
    })
  }
  if (!(STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES as readonly string[]).includes(campaign.status)) {
    throw createError({
      statusCode: 400,
      message: `A campaign that is ${campaign.status} cannot be used in a rule.`
    })
  }
  if (!campaign.emailTemplate) {
    throw createError({ statusCode: 400, message: 'This campaign has no email template.' })
  }
  if (!campaign.sender?.email) {
    throw createError({ statusCode: 400, message: 'This campaign has no sender.' })
  }
  await assertCampaignEmailTemplateApprovedForSend({ conn, campaignId, auth, campaign })

  const check = await inspectCampaignUnsubscribeSecondCheck(conn, campaign)
  if (check.footerAppended && check.templateId) {
    await persistCampaignTemplateHtmlAfterUnsubscribeCheck(conn, check.templateId, check.html)
  }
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
