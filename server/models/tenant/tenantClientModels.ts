import type { Connection, Model } from 'mongoose'
import { brevoTrackingEventSchema } from './BrevoTrackingEvent'
import { campaignSchema } from './Campaign'
import { campaignRecipientSchema } from './CampaignRecipient'
import { campaignStatusRuleSchema } from './CampaignStatusRule'
import { campaignStatusRuleOptOutSchema } from './CampaignStatusRuleOptOut'
import { contactTypeSchema } from './ContactType'
import { contactSchema } from './Contact'
import { emailDynamicVariableSchema } from './EmailDynamicVariable'
import { emailTemplateSchema } from './EmailTemplate'
import { emailTemplateCategorySchema } from './EmailTemplateCategory'
import { flyerSchema } from './Flyer'
import { loanOfficerDirectorySchema } from './LoanOfficerDirectory'
import { manualRecipientSchema } from './ManualRecipients'
import { recipientFilterSchema } from './RecipientFilter'
import { recipientListSchema } from './RecipientList'
import { recipientListMemberSchema } from './RecipientListMember'
import { unsubscribeTokenResponseSchema } from './UnsubscribeTokenResponse'

export type TenantClientModels = {
  Campaign: Model<unknown>
  CampaignRecipient: Model<unknown>
  CampaignStatusRule: Model<unknown>
  CampaignStatusRuleOptOut: Model<unknown>
  ManualRecipient: Model<unknown>
  EmailTemplate: Model<unknown>
  EmailTemplateCategory: Model<unknown>
  Flyer: Model<unknown>
  EmailDynamicVariable: Model<unknown>
  ContactType: Model<unknown>
  RecipientFilter: Model<unknown>
  Contact: Model<unknown>
  LoanOfficerDirectory: Model<unknown>
  RecipientList: Model<unknown>
  RecipientListMember: Model<unknown>
  UnsubscribeTokenResponse: Model<unknown>
  BrevoTrackingEvent: Model<unknown>
}

export function getTenantClientModels(conn: Connection): TenantClientModels {
  return {
    Campaign: conn.models.Campaign || conn.model('Campaign', campaignSchema),
    CampaignRecipient:
      conn.models.CampaignRecipient ||
      conn.model('CampaignRecipient', campaignRecipientSchema),
    CampaignStatusRule:
      conn.models.CampaignStatusRule ||
      conn.model('CampaignStatusRule', campaignStatusRuleSchema),
    CampaignStatusRuleOptOut:
      conn.models.CampaignStatusRuleOptOut ||
      conn.model('CampaignStatusRuleOptOut', campaignStatusRuleOptOutSchema),
    ManualRecipient:
      conn.models.ManualRecipient ||
      conn.model('ManualRecipient', manualRecipientSchema),
    EmailTemplate:
      conn.models.EmailTemplate || conn.model('EmailTemplate', emailTemplateSchema),
    EmailTemplateCategory:
      conn.models.EmailTemplateCategory ||
      conn.model('EmailTemplateCategory', emailTemplateCategorySchema),
    Flyer: conn.models.Flyer || conn.model('Flyer', flyerSchema),
    EmailDynamicVariable:
      conn.models.EmailDynamicVariable ||
      conn.model('EmailDynamicVariable', emailDynamicVariableSchema),
    ContactType:
      conn.models.ContactType || conn.model('ContactType', contactTypeSchema),
    RecipientFilter:
      conn.models.RecipientFilter ||
      conn.model('RecipientFilter', recipientFilterSchema),
    Contact: conn.models.Contact || conn.model('Contact', contactSchema),
    LoanOfficerDirectory:
      conn.models.LoanOfficerDirectory ||
      conn.model('LoanOfficerDirectory', loanOfficerDirectorySchema),
    RecipientList:
      conn.models.RecipientList ||
      conn.model('RecipientList', recipientListSchema),
    RecipientListMember:
      conn.models.RecipientListMember ||
      conn.model('RecipientListMember', recipientListMemberSchema),
    UnsubscribeTokenResponse:
      conn.models.UnsubscribeTokenResponse ||
      conn.model('UnsubscribeTokenResponse', unsubscribeTokenResponseSchema),
    BrevoTrackingEvent:
      conn.models.BrevoTrackingEvent ||
      conn.model('BrevoTrackingEvent', brevoTrackingEventSchema)
  } as TenantClientModels
}
