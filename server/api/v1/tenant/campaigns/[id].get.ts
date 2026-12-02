import mongoose from 'mongoose'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { CampaignLean, CampaignModel } from '@server/types/tenant/campaign.model'
import type { CampaignRecipientLean, CampaignRecipientModel } from '@server/types/tenant/campaignRecipient.model'
import type { ContactLean, ContactModel } from '@server/types/tenant/contact.model'
import type { EmailTemplateDoc, EmailTemplateModel } from '@server/types/tenant/emailTemplate.model'
import type { ManualRecipientLean, ManualRecipientModel } from '@server/types/tenant/manualRecipient.model'
import { getTenantConnectionFromEvent } from '@server/tenant/connection'
import { withMarketableContactFilter } from '@server/utils/contact/marketableContact'
import { mergeTenantOwnerEmailScopeFilter } from '@server/utils/contactOwnerFilter'
import { materializeEmailTemplateHtmlIfNeeded } from '@server/utils/emailTemplate/materializeEmailTemplateHtmlIfNeeded'
import { emailTemplateApprovalApiPayload } from '@server/utils/emailTemplate/emailTemplateApproval'
import {
  isEmailTemplateSendableStatus,
  resolveEmailTemplateApprovalStatus
} from '~~/shared/emailTemplateApproval'
import { resolveRecipientListContactRows } from '@server/utils/recipient/resolveRecipientListEmails'
import { resolveEmailTemplateHtml } from '~~/shared/utils/emailEditorHtml'
import { isCampaignLiveListAudience } from '~~/shared/campaignAdvancedRecipientFilters'
import {
  advancedRecipientFiltersFromListDoc,
  type AdvancedRecipientFiltersInitial
} from '@server/utils/campaign/advancedFiltersFromList'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) throw createError({ statusCode: 400, message: 'Campaign ID is required' })

  // Taken BEFORE the recipients are read (with a small margin for clock drift between servers), so
  // anyone a status rule adds afterwards is known to be unseen by the page that loads this.
  const recipientsLoadedAt = new Date(Date.now() - 2000).toISOString()

  const conn = await getTenantConnectionFromEvent(event)
  const { Campaign, CampaignRecipient, ManualRecipient, EmailTemplate, Contact } =
    getTenantClientModels(conn)

  const campaign = await (Campaign as CampaignModel)
    .findOne(mergeTenantOwnerEmailScopeFilter({ _id: id }, event.context.auth))
    .select(
      '_id name sender recipientsType recipientsListId liveListAudience subject previewText status scheduledAt emailTemplate mergeUserSnapshot replyTo metadata createdBy createdAt updatedAt'
    )
    .lean<CampaignLean | null>()
  if (!campaign) throw createError({ statusCode: 404, message: 'Campaign not found' })

  // Filter-built campaigns: hand the edit page the saved filter settings of the campaign's own list.
  let advancedRecipientFilters: AdvancedRecipientFiltersInitial | undefined
  if (isCampaignLiveListAudience(campaign)) {
    const { RecipientList } = getTenantClientModels(conn)
    const listDoc = await RecipientList.findById(String(campaign.recipientsListId))
      .select(
        'audience filterMode criterionJoins filterRows filterGroups groupJoins membershipScope membershipOwnerEmails audienceStatuses'
      )
      .lean<Record<string, unknown> | null>()
    if (listDoc) {
      advancedRecipientFilters = advancedRecipientFiltersFromListDoc(listDoc, event.context.auth)
    }
  }

  let recipients: {
    email: string
    contactId?: string
    status?: string
    sentAt?: string
    error?: string
  }[] = []
  const campaignRecipients =
    campaign.status === 'Draft'
      ? []
      : await (CampaignRecipient as CampaignRecipientModel)
          .find({ campaign: campaign._id })
          .select('email status sentAt error')
          .lean<CampaignRecipientLean[]>()
  if (campaignRecipients.length) {
    recipients = campaignRecipients.map((r) => ({
      email: r.email,
      status: r.status,
      sentAt: r.sentAt ? new Date(r.sentAt).toISOString() : undefined,
      error: r.error
    }))
  } else if (campaign.recipientsType === 'manual' || campaign.recipientsType === 'list') {
    // Prefer campaign snapshot (supports list subset without mutating the source list).
    const docs = await (ManualRecipient as ManualRecipientModel)
      .find({ campaign: campaign._id })
      .select('contact')
      .lean<ManualRecipientLean[]>()
    const contactIds = docs.map((r) => r.contact).filter(Boolean) as mongoose.Types.ObjectId[]
    const uniqueIds = [...new Set(contactIds.map((id) => String(id)))].map(
      (s) => new mongoose.Types.ObjectId(s)
    )
    const contacts =
      uniqueIds.length > 0
        ? await (Contact as ContactModel)
            .find(withMarketableContactFilter({ _id: { $in: uniqueIds } }))
            .select('email')
            .lean<ContactLean[]>()
        : []
    const emailByContactId = new Map<string, string>(
      contacts.map((c) => [String(c._id), (c.email ?? '').trim().toLowerCase()])
    )
    recipients = docs
      .map((r) => ({
        email: emailByContactId.get(String(r.contact)) ?? '',
        contactId: String(r.contact)
      }))
      .filter((r) => r.email.trim().length > 0)

    // Legacy / unsynced list drafts: fall back to live list membership with contact ids.
    if (
      !recipients.length &&
      campaign.recipientsType === 'list' &&
      String(campaign.recipientsListId ?? '').trim()
    ) {
      const rows = await resolveRecipientListContactRows(
        conn,
        String(campaign.recipientsListId)
      )
      recipients = rows.map((r) => ({ email: r.email, contactId: r.contactId }))
    }
  }

  recipients = recipients.filter((r) => (r.email ?? '').trim().length > 0)

  let emailTemplate: { html: string; name: string } | null = null
  let templateHtml: string | null = null
  let templateHtmlSource: 'editor' | 'upload' | 'custom' = 'editor'
  let linkedTemplate: EmailTemplateDoc | null = null
  if (campaign.emailTemplate) {
    linkedTemplate = await (EmailTemplate as EmailTemplateModel)
      .findById(campaign.emailTemplate)
      .lean<EmailTemplateDoc | null>()
    if (linkedTemplate) {
      const model = EmailTemplate as EmailTemplateModel
      const rawHtml = await materializeEmailTemplateHtmlIfNeeded({
        EmailTemplate: model,
        id: String(linkedTemplate._id),
        htmlTemplate: linkedTemplate.htmlTemplate ?? linkedTemplate.html ?? ''
      })
      emailTemplate = { name: linkedTemplate.name, html: rawHtml }
      templateHtmlSource =
        linkedTemplate.htmlSource === 'upload'
          ? 'upload'
          : linkedTemplate.htmlSource === 'custom'
            ? 'custom'
            : 'editor'
      templateHtml = resolveEmailTemplateHtml({
        htmlTemplate: rawHtml,
        css: linkedTemplate.css
      })
    }
  }

  const saveHtmlToLibrary = linkedTemplate
    ? linkedTemplate.saveToLibrary !== false
    : undefined

  const approval = linkedTemplate
    ? emailTemplateApprovalApiPayload(linkedTemplate, event.context.auth)
    : null
  const emailTemplateApprovalStatus = approval
    ? resolveEmailTemplateApprovalStatus(linkedTemplate?.approvalStatus)
    : undefined
  // Approvers (Marketing / OM) may send even while the linked template is pending.
  const emailTemplateSendable =
    !approval ||
    isEmailTemplateSendableStatus(linkedTemplate?.approvalStatus) ||
    approval.canApprove === true

  return {
    campaign: {
      id: String(campaign._id),
      name: campaign.name,
      sender: campaign.sender,
      senderMode: campaign.senderMode === 'selected' ? 'selected' : 'contact_owner',
      recipientsType: campaign.recipientsType,
      recipientsListId: campaign.recipientsListId,
      ...(advancedRecipientFilters
        ? { liveListAudience: true, advancedRecipientFilters }
        : {}),
      subject: campaign.subject,
      previewText: campaign.previewText?.trim() || '',
      status: campaign.status,
      scheduledAt: campaign.scheduledAt
        ? new Date(campaign.scheduledAt).toISOString()
        : undefined,
      recipients,
      recipientsLoadedAt,
      emailTemplate,
      emailTemplateId: linkedTemplate ? String(campaign.emailTemplate) : undefined,
      templateHtml,
      templateHtmlSource,
      saveHtmlToLibrary,
      ...(emailTemplateApprovalStatus
        ? {
            emailTemplateApprovalStatus,
            emailTemplateSendable,
            emailTemplateCanApprove: approval?.canApprove === true
          }
        : {}),
      mergeUserSnapshot: campaign.mergeUserSnapshot,
      replyTo: campaign.replyTo,
      ownerEmail: campaign.metadata?.ownerEmail?.trim() || undefined,
      createdBy: campaign.createdBy?.trim() || undefined,
      createdAt: campaign.createdAt,
      updatedAt: campaign.updatedAt
    }
  }
})
