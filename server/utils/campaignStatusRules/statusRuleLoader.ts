import type { Connection } from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type {
  CampaignStatusRuleLean,
  CampaignStatusRuleModel
} from '@server/types/tenant/campaignStatusRule.model'
import type { StatusRuleLite } from '~~/shared/campaignStatusRules'

/** A rule as the engine uses it (plain ids and dates). */
export type EngineStatusRule = StatusRuleLite & {
  name: string
  includeExisting: boolean
  enabledAt: Date | null
}

export function toEngineStatusRule(doc: CampaignStatusRuleLean): EngineStatusRule {
  return {
    id: String(doc._id),
    name: doc.name,
    kind: doc.kind,
    enabled: doc.enabled === true,
    statuses: doc.statuses ?? [],
    campaignId: doc.campaignId ? String(doc.campaignId) : undefined,
    campaignScope: doc.campaignScope === 'selected' ? 'selected' : 'all',
    campaignIds: (doc.campaignIds ?? []).map(String),
    contactOwnerEmails: (doc.contactOwnerEmails ?? []).map((e) => String(e).trim().toLowerCase()),
    includeExisting: doc.includeExisting === true,
    enabledAt: doc.enabledAt ? new Date(doc.enabledAt) : null
  }
}

export async function loadEnabledStatusRules(conn: Connection): Promise<EngineStatusRule[]> {
  const { CampaignStatusRule } = getTenantClientModels(conn)
  const docs = await (CampaignStatusRule as CampaignStatusRuleModel)
    .find({ enabled: true })
    .lean<CampaignStatusRuleLean[]>()
  return docs.map(toEngineStatusRule)
}
