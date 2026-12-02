import type { Model, Types } from 'mongoose'
import type { StatusRuleCampaignScope, StatusRuleKind } from '~~/shared/campaignStatusRules'

export interface CampaignStatusRuleLean {
  _id: Types.ObjectId
  name: string
  kind: StatusRuleKind
  enabled: boolean
  statuses: string[]
  campaignId?: string
  campaignScope?: StatusRuleCampaignScope
  campaignIds?: string[]
  includeExisting?: boolean
  enabledAt?: Date | null
  contactOwnerEmails?: string[]
  createdBy?: string
  updatedBy?: string
  lastRunAt?: Date | null
  lastError?: string
  totalEnrolled?: number
  totalRemoved?: number
  createdAt?: Date
  updatedAt?: Date
}

export type CampaignStatusRuleModel = Model<CampaignStatusRuleLean>
