import mongoose from 'mongoose'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { CampaignLean, CampaignModel } from '@server/types/tenant/campaign.model'
import type {
  CampaignStatusRuleLean,
  CampaignStatusRuleModel
} from '@server/types/tenant/campaignStatusRule.model'
import type { ManualRecipientModel } from '@server/types/tenant/manualRecipient.model'
import { requireTenantStatusCampaignRules } from '@server/utils/requireTenantStatusCampaignRules'
import { getStatusCampaignRulesFeatureState } from '@server/utils/campaignStatusRules/statusCampaignRulesFeature'
import {
  statusRuleToResponse,
  statusRuleVisibilityFilter
} from '@server/utils/campaignStatusRules/statusRuleApi'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { withMarketableContactFilter } from '@server/utils/contact/marketableContact'
import { MARKETING_STATUS_CATEGORIES } from '~~/shared/marketingStatusCategories'
import {
  LENDINGQB_STANDARD_STATUSES,
  canonicalLendingQbStatusKey,
  lendingQbCategoryOfKey
} from '~~/shared/lendingQbStatusCategories'
import {
  statusRuleCategoryToken,
  STATUS_RULE_STATUS_PREFIX
} from '~~/shared/campaignStatusRules'

const MAX_CAMPAIGNS = 500
const MAX_STATUS_OPTIONS = 100

/**
 * Status Automation page data: the caller's rules (with how many people are listed on the campaign each
 * enroll rule feeds), the campaigns they can pick, and the statuses they can pick (the five marketing
 * categories plus every LendingQB status seen on their contacts).
 */
export default defineEventHandler(async (event) => {
  const { auth, dbName } = await requireTenantStatusCampaignRules(event)
  const conn = await getTenantConnectionFromEvent(event)
  const { CampaignStatusRule, Campaign, ManualRecipient, Contact } = getTenantClientModels(conn)
  const feature = await getStatusCampaignRulesFeatureState(dbName)

  const [ruleDocs, campaignDocs, statusRows] = await Promise.all([
    (CampaignStatusRule as CampaignStatusRuleModel)
      .find(statusRuleVisibilityFilter(auth))
      .sort({ createdAt: -1 })
      .lean<CampaignStatusRuleLean[]>(),
    (Campaign as CampaignModel)
      .find(mergeTenantOwnerEmailScopeFilter({}, auth))
      .sort({ createdAt: -1 })
      .limit(MAX_CAMPAIGNS)
      .select('name status')
      .lean<Array<Pick<CampaignLean, '_id' | 'name' | 'status'>>>(),
    Contact.aggregate<{ _id: string; label: string; n: number }>([
      {
        $match: mergeTenantOwnerEmailScopeFilter(
          withMarketableContactFilter({ loanStatusKey: { $type: 'string', $ne: '' } }),
          auth
        )
      },
      { $group: { _id: '$loanStatusKey', label: { $first: '$loanStatus' }, n: { $sum: 1 } } },
      { $sort: { n: -1, _id: 1 } },
      { $limit: MAX_STATUS_OPTIONS }
    ])
  ])

  // A rule can point at a campaign older than the newest MAX_CAMPAIGNS; look those up too so its
  // name and status still show (and it can still be edited).
  const listed = new Set(campaignDocs.map((c) => String(c._id)))
  const referenced = [
    ...new Set(
      ruleDocs.flatMap((r) => [r.campaignId ? String(r.campaignId) : '', ...(r.campaignIds ?? [])])
    )
  ].filter((cid) => cid && !listed.has(cid) && mongoose.isValidObjectId(cid))
  const extraCampaigns = referenced.length
    ? await (Campaign as CampaignModel)
        .find(
          mergeTenantOwnerEmailScopeFilter(
            { _id: { $in: referenced.map((cid) => new mongoose.Types.ObjectId(cid)) } },
            auth
          )
        )
        .select('name status')
        .lean<Array<Pick<CampaignLean, '_id' | 'name' | 'status'>>>()
    : []
  const allCampaigns = [...campaignDocs, ...extraCampaigns]
  const campaignName = new Map(allCampaigns.map((c) => [String(c._id), c]))
  const feedIds = [
    ...new Set(ruleDocs.filter((r) => r.kind === 'enroll' && r.campaignId).map((r) => String(r.campaignId)))
  ]
  const enrolledCounts = new Map<string, number>()
  if (feedIds.length) {
    const rows = await (ManualRecipient as ManualRecipientModel).aggregate<{
      _id: unknown
      n: number
    }>([
      { $match: { campaign: { $in: feedIds.map((id) => new mongoose.Types.ObjectId(id)) } } },
      { $group: { _id: '$campaign', n: { $sum: 1 } } }
    ])
    for (const row of rows) enrolledCounts.set(String(row._id), row.n)
  }

  // Fold LendingQB spellings into one item per status ("Lead New" and "New Lead" are one status).
  const merged = new Map<string, { count: number; labels: Map<string, number> }>()
  for (const row of statusRows) {
    const canonical = canonicalLendingQbStatusKey(row._id)
    if (!canonical) continue
    const entry = merged.get(canonical) ?? { count: 0, labels: new Map<string, number>() }
    entry.count += row.n
    const label = String(row.label || row._id).trim()
    entry.labels.set(label, (entry.labels.get(label) ?? 0) + row.n)
    merged.set(canonical, entry)
  }

  // The standard statuses always show (even before a contact has them) so rules can be set up
  // ahead of time. Their order follows the requirements list; other statuses come after.
  const standardLabel = new Map<string, string>()
  const standardOrder = new Map<string, number>()
  for (const category of MARKETING_STATUS_CATEGORIES) {
    for (const label of LENDINGQB_STANDARD_STATUSES[category.key]) {
      const canonical = canonicalLendingQbStatusKey(label)
      standardLabel.set(canonical, label)
      standardOrder.set(canonical, standardOrder.size)
      if (!merged.has(canonical)) merged.set(canonical, { count: 0, labels: new Map<string, number>() })
    }
  }

  const categoryCounts = new Map<string, number>()
  const statusOptions = [...merged.entries()]
    .map(([canonical, entry]) => {
      const category = lendingQbCategoryOfKey(canonical)
      if (category) categoryCounts.set(category, (categoryCounts.get(category) ?? 0) + entry.count)
      const observed = [...entry.labels.entries()].sort((x, y) => y[1] - x[1])[0]?.[0]
      return {
        order: standardOrder.get(canonical) ?? Number.MAX_SAFE_INTEGER,
        value: `${STATUS_RULE_STATUS_PREFIX}${canonical}`,
        label: standardLabel.get(canonical) ?? (observed || canonical),
        kind: 'status' as const,
        count: entry.count,
        category: category ?? null
      }
    })
    .sort((x, y) => x.order - y.order || y.count - x.count || x.label.localeCompare(y.label))
    .map((o) => ({ value: o.value, label: o.label, kind: o.kind, count: o.count, category: o.category }))

  return {
    feature: {
      lendingQbStatusOn: feature.lendingQbStatusOn,
      active: feature.active
    },
    rules: ruleDocs.map((doc) => {
      const campaign = doc.campaignId ? campaignName.get(String(doc.campaignId)) : undefined
      return {
        ...statusRuleToResponse(doc),
        campaignName: campaign?.name ?? '',
        campaignStatus: campaign?.status ?? '',
        enrolledCount: doc.campaignId ? enrolledCounts.get(String(doc.campaignId)) ?? 0 : 0
      }
    }),
    campaigns: allCampaigns.map((c) => ({ id: String(c._id), name: c.name, status: c.status })),
    statuses: [
      ...MARKETING_STATUS_CATEGORIES.map((category) => ({
        value: statusRuleCategoryToken(category.key),
        label: category.label,
        kind: 'category' as const,
        count: categoryCounts.get(category.key) ?? 0,
        category: category.key
      })),
      ...statusOptions
    ]
  }
})
