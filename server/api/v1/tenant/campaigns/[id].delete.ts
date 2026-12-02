import type { Model, Types } from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { removeCampaignAudienceListIfUnused } from '@server/utils/campaign/removeCampaignAudienceListIfUnused'
import { isCampaignLiveListAudience } from '~~/shared/campaignAdvancedRecipientFilters'

interface CampaignDoc {
  _id: Types.ObjectId
  recipientsType?: string
  recipientsListId?: string
  liveListAudience?: boolean
}

interface RecipientDoc {
  campaign: Types.ObjectId
}

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, message: 'Campaign ID is required' })

  const conn = await getTenantConnectionFromEvent(event)
  const { Campaign, CampaignRecipient, ManualRecipient } = getTenantClientModels(conn)

  const campaign = await (Campaign as Model<CampaignDoc>).findOne(
    mergeTenantOwnerEmailScopeFilter({ _id: id }, event.context.auth)
  )
  if (!campaign) throw createError({ statusCode: 404, message: 'Campaign not found' })

  // A campaign that an Auto Enroll rule feeds is that rule's campaign (even while the rule is
  // paused: turning it back on would point at nothing), so the rule has to go first.
  const { CampaignStatusRule, CampaignStatusRuleOptOut } = getTenantClientModels(conn)
  const Rule = CampaignStatusRule as Model<{ name: string; enabled?: boolean }>
  const feeding = await Rule.findOne({ kind: 'enroll', campaignId: String(id) })
    .select('name enabled')
    .lean<{ name: string; enabled?: boolean } | null>()
  if (feeding) {
    throw createError({
      statusCode: 409,
      message: `This campaign is used by the Auto Enroll rule "${feeding.name}". Delete that rule first.`
    })
  }

  await Promise.all([
    (CampaignRecipient as Model<RecipientDoc>).deleteMany({ campaign: id }),
    (ManualRecipient as Model<RecipientDoc>).deleteMany({ campaign: id }),
    (CampaignStatusRuleOptOut as Model<RecipientDoc>).deleteMany({ campaign: id })
  ])
  await (Campaign as Model<CampaignDoc>).findByIdAndDelete(id)

  // Auto Remove rules that named this campaign no longer have it. A rule left with no campaign at
  // all is paused (it would otherwise quietly guard nothing) and says why.
  await Rule.updateMany(
    { kind: 'exclude', campaignScope: 'selected', campaignIds: String(id) },
    { $pull: { campaignIds: String(id) } }
  )
  await Rule.updateMany(
    { kind: 'exclude', campaignScope: 'selected', campaignIds: { $size: 0 }, enabled: true },
    {
      $set: {
        enabled: false,
        lastError: 'Paused: the campaign this rule protected was deleted. Pick a campaign and turn it on again.'
      }
    }
  )

  // A filter-built campaign owns an auto-created list: remove it with the campaign unless another
  // campaign (e.g. a duplicate) still follows it.
  if (isCampaignLiveListAudience(campaign)) {
    await removeCampaignAudienceListIfUnused(conn, String(campaign.recipientsListId))
  }

  return { ok: true }
})
