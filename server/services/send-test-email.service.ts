import mongoose from 'mongoose'
import type { Connection } from 'mongoose'
import { getTenantClientModels } from '../models/tenant/tenantClientModels'
import type { CampaignLean, CampaignModel } from '../types/tenant/campaign.model'
import type { EmailDynamicVariableModel } from '../types/tenant/emailDynamicVariable.model'
import type { EmailTemplateDoc, EmailTemplateModel } from '../types/tenant/emailTemplate.model'
import { materializeEmailTemplateHtmlIfNeeded } from '../utils/emailTemplate/materializeEmailTemplateHtmlIfNeeded'
import { assertCampaignEmailTemplateApprovedForSend } from '../utils/emailTemplate/assertCampaignEmailTemplateApprovedForSend'
import { emailClientSafeImageHtml } from '~~/shared/utils/emailTemplateHtmlImages'
import { isValidMarketingEmail, normalizeMarketingEmail } from '../helpers/marketingEmail'
import { getRegistryConnection } from '../lib/mongoose'
import {
  findRegistryTenantByDbName,
  isRegisteredTenantAuthContext
} from '../tenant/registry-auth'
import { mergeTenantOwnerEmailScopeFilter } from '../utils/contactOwnerFilter'
import { isAllowedSelectedCampaignSenderEmail } from '@server/utils/campaign/listCampaignSenderCandidates'
import type { ContactModel } from '../types/tenant/contact.model'
import { shouldUsePersistedSelectedLoSender } from '~~/shared/persistedSelectedLoSender'
import {
  type DraftRecipientContext,
  previewContactForDraft,
  previewContactForSavedCampaign
} from '../utils/emailMerge/campaignAudience'
import {
  applyDefaultUnsubscribeMergeValue,
  composeEmailMergeRoot,
  fetchEnabledEmailDynamicVariableBindings
} from '../utils/emailMerge/composeMergeRoot'
import {
  tenantUserFieldsFromAuth,
  mergeUserSnapshotsForEmail,
  nmlsFromHandoffLoDirectory,
  userMergeSnapshotFromContactOwner
} from '../utils/emailMerge/tenantUserFromAuth'
import { findContactOwnerProfileByEmail } from '../utils/campaign/findContactOwnerProfileByEmail'
import { parseAllowTenantLoEmailSignature } from '~~/shared/allowTenantLoEmailSignature'
import {
  appendLoEmailSignature,
  buildLoEmailSignatureProfile
} from '~~/shared/emailLoSignature'
import { hostLoEmailSignatureImagesInHtml } from './loEmailSignatureHostedImages.service'
import { userMergeSnapshotFromDynamicVariableFallbacks } from '../utils/emailMerge/userFieldFallbacksFromDynamicBindings'
import {
  buildReplyToFromContactOwner,
  buildSenderFromContactOwner,
  applyCampaignFromAddressMode,
  resolveSelectedLoSender
} from '@server/utils/email/replyToFromContactMetadata'
import { getMarketingPublicBaseUrl } from '@server/utils/marketingPublicBaseUrl'
import { listUnsubscribeHeadersForContact } from '@server/utils/email/listUnsubscribeHeaders'
import { sendCampaignOutboundEmail } from './campaignOutboundEmail.service'
import { applyEmailPreviewText } from '~~/shared/emailPreviewText'
import { mergeMustacheTemplate } from '~~/shared/utils/emailTemplateMerge'
import type { CampaignFromAddressMode } from '~~/shared/campaignFromAddressMode'
import { isSelectedCampaignSenderMode } from '~~/shared/campaignSenderMode'
import { resolveEmailTemplateHtml } from '~~/shared/utils/emailEditorHtml'
import { renderCampaignEmailHtmlForSend } from '~~/shared/utils/renderCampaignEmailHtml'
import {
  applyCampaignCtaLinks,
  rewriteCtaLinksForRedirect,
  type CampaignCtaLink
} from '~~/shared/campaignCtaLinks'
import { ctaClickUrlBuilder } from '../utils/ctaClickToken'
import { parseAllowTenantCtaClickTracking } from '~~/shared/allowTenantCtaClickTracking'
import { inlineEmailCss } from '../utils/email/inlineEmailCss'

export interface SendCampaignTestEmailInput {
  recipient: string
  campaignId?: string
  subject?: string
  previewText?: string
  senderName?: string
  senderEmail?: string
  /** Draft test only: must be `selected` with toggle ON to skip contact-owner rewrite. */
  senderMode?: string
  templateHtml?: string
  templateHtmlSource?: 'editor' | 'upload'
  recipientsType?: 'list' | 'manual'
  recipientsListId?: string
  recipientsManual?: string[]
}

export interface SendCampaignTestEmailResult {
  ok: true
  messageId?: string
}

const TEST_SUBJECT_PREFIX = '[Test] '

async function resolveCampaignTemplateHtml(
  EmailTemplate: EmailTemplateModel,
  campaign: CampaignLean
): Promise<string> {
  if (!campaign.emailTemplate) return ''
  const template = await EmailTemplate.findById(campaign.emailTemplate).lean<EmailTemplateDoc | null>()
  if (!template) return ''
  const rawHtml = await materializeEmailTemplateHtmlIfNeeded({
    EmailTemplate,
    id: String(template._id),
    htmlTemplate: template.htmlTemplate ?? template.html ?? ''
  })
  if (!rawHtml.trim()) return ''
  return resolveEmailTemplateHtml({
    htmlTemplate: rawHtml,
    css: template.css
  })
}

function testSubjectLine(subject: string): string {
  const trimmed = subject.trim() || 'Campaign'
  if (trimmed.toLowerCase().startsWith('[test]')) return trimmed
  return `${TEST_SUBJECT_PREFIX}${trimmed}`
}

async function resolveRegistryMeta(dbName: string): Promise<{
  brevoTenantTagValue: string
  unsubscribeSigningSecret?: string
  crmAppUrl?: string
  campaignFromAddressMode: CampaignFromAddressMode
  allowTenantEditSender: boolean
  allowTenantCtaClickTracking: boolean
  allowTenantLoEmailSignature: boolean
  loEmailSignatureHtml: string | null
}> {
  let brevoTenantTagValue = dbName
  let unsubscribeSigningSecret: string | undefined
  let crmAppUrl: string | undefined
  let campaignFromAddressMode: CampaignFromAddressMode = 'default'
  let allowTenantEditSender = false
  let allowTenantCtaClickTracking = false
  let allowTenantLoEmailSignature = false
  let loEmailSignatureHtml: string | null = null
  try {
    const registry = await getRegistryConnection()
    const row = await findRegistryTenantByDbName(registry, dbName)
    const tid = row?.tenantId?.trim()
    if (tid) brevoTenantTagValue = tid
    if (row?.clientKeyHash) unsubscribeSigningSecret = row.clientKeyHash
    if (row?.crmAppUrl) crmAppUrl = row.crmAppUrl
    if (row?.campaignFromAddressMode) campaignFromAddressMode = row.campaignFromAddressMode
    allowTenantEditSender = row?.allowTenantEditSender === true
    allowTenantCtaClickTracking = parseAllowTenantCtaClickTracking(row?.allowTenantCtaClickTracking)
    allowTenantLoEmailSignature = parseAllowTenantLoEmailSignature(row?.allowTenantLoEmailSignature)
    loEmailSignatureHtml = row?.loEmailSignatureHtml ?? null
  } catch (err) {
    console.warn('[TestEmail] registry lookup failed', { dbName, err })
  }
  return {
    brevoTenantTagValue,
    unsubscribeSigningSecret,
    crmAppUrl,
    campaignFromAddressMode,
    allowTenantEditSender,
    allowTenantCtaClickTracking,
    allowTenantLoEmailSignature,
    loEmailSignatureHtml
  }
}

function crmAppUrlFromAuth(auth: unknown): string | undefined {
  if (!auth || typeof auth !== 'object' || !('crmAppUrl' in auth)) return undefined
  const raw = (auth as { crmAppUrl?: unknown }).crmAppUrl
  return typeof raw === 'string' ? raw.trim() || undefined : undefined
}

export async function sendCampaignTestEmail(
  conn: Connection,
  auth: unknown,
  input: SendCampaignTestEmailInput
): Promise<SendCampaignTestEmailResult> {
  const recipient = normalizeMarketingEmail(input.recipient)
  if (!isValidMarketingEmail(recipient)) {
    throw createError({ statusCode: 400, message: 'A valid recipient email is required' })
  }

  const dbName = conn.db?.databaseName
  if (!dbName) {
    throw createError({ statusCode: 500, message: 'Tenant connection has no database name' })
  }

  const models = getTenantClientModels(conn)
  const { Campaign, Contact, EmailDynamicVariable, EmailTemplate } = models
  const dynamicVariableBindings = await fetchEnabledEmailDynamicVariableBindings(
    EmailDynamicVariable as EmailDynamicVariableModel
  )

  const registryMeta = await resolveRegistryMeta(dbName)
  const crmAppUrl = registryMeta.crmAppUrl ?? crmAppUrlFromAuth(auth)
  const marketingBase = getMarketingPublicBaseUrl()
  const previewUnsubscribePlaceholder = crmAppUrl
    ? `${crmAppUrl.replace(/\/+$/, '')}/marketing/unsubscribe?token=preview`
    : marketingBase
      ? `${marketingBase}/api/v1/unsubscribe?token=preview`
      : undefined
  const authSnap = tenantUserFieldsFromAuth(auth)
  const variableFallback = userMergeSnapshotFromDynamicVariableFallbacks(dynamicVariableBindings)

  const campaignId = String(input.campaignId ?? '').trim()
  let previewTextSource = String(input.previewText ?? '')
  let subject: string
  let templateHtml: string
  let sender: { name: string; email: string }
  let mergeRoot: Record<string, unknown>
  let replyTo: { email: string; name: string } | undefined
  let campaignTag: string | undefined
  let unsubscribeContactId: string | undefined
  let savedCtaLinks: CampaignCtaLink[] | undefined
  let useSelectedLoSender: boolean
  let signatureContact: { metadata?: Record<string, unknown> } | null
  let campaignMergeUserSnapshot: CampaignLean['mergeUserSnapshot'] | undefined = undefined

  if (campaignId) {
    if (!mongoose.isValidObjectId(campaignId)) {
      throw createError({ statusCode: 400, message: 'Invalid campaignId' })
    }
    const campaign = await (Campaign as CampaignModel)
      .findOne(mergeTenantOwnerEmailScopeFilter({ _id: campaignId }, auth))
      .lean<CampaignLean | null>()
    if (!campaign) throw createError({ statusCode: 404, message: 'Campaign not found' })

    await assertCampaignEmailTemplateApprovedForSend({
      conn,
      campaignId,
      auth,
      campaign
    })

    templateHtml = await resolveCampaignTemplateHtml(EmailTemplate as EmailTemplateModel, campaign)
    subject = String(campaign.subject ?? '').trim()
    previewTextSource = String(campaign.previewText ?? previewTextSource)
    if (!templateHtml) {
      throw createError({ statusCode: 400, message: 'Campaign has no email design' })
    }
    if (!String(campaign.sender?.email ?? '').trim()) {
      throw createError({ statusCode: 400, message: 'Campaign has no sender email' })
    }

    const contact = await previewContactForSavedCampaign(conn, campaignId)
    signatureContact = contact ?? null
    unsubscribeContactId = contact?._id ? String(contact._id) : undefined
    campaignMergeUserSnapshot = campaign.mergeUserSnapshot
    const operatorFallback = mergeUserSnapshotsForEmail(authSnap, campaign.mergeUserSnapshot)
    const storedSender = {
      name: String(campaign.sender?.name ?? '').trim(),
      email: String(campaign.sender?.email ?? '').trim()
    }
    // Honor DB `selected` even if the registry toggle was later turned off.
    useSelectedLoSender = shouldUsePersistedSelectedLoSender({
      senderMode: campaign.senderMode,
      senderEmail: storedSender.email
    })
    if (useSelectedLoSender) {
      sender = resolveSelectedLoSender(storedSender, operatorFallback)
    } else {
      sender = buildSenderFromContactOwner(
        contact ?? null,
        storedSender,
        operatorFallback,
        variableFallback
      )
    }
    mergeRoot = composeEmailMergeRoot(
      contact ?? null,
      dynamicVariableBindings,
      operatorFallback,
      true
    )
    applyDefaultUnsubscribeMergeValue(mergeRoot, {
      dbName,
      contactId: contact?._id ? String(contact._id) : undefined,
      clientKeyHash: registryMeta.unsubscribeSigningSecret,
      crmAppUrl,
      previewPlaceholder: previewUnsubscribePlaceholder
    })
    replyTo =
      buildReplyToFromContactOwner(null, operatorFallback) ??
      buildReplyToFromContactOwner(contact) ??
      buildReplyToFromContactOwner(null, undefined, variableFallback)
    if (!useSelectedLoSender) {
      sender = applyCampaignFromAddressMode(sender, replyTo, registryMeta.campaignFromAddressMode)
    }
    campaignTag = campaignId
    savedCtaLinks = campaign.ctaLinks
  } else {
    templateHtml = String(input.templateHtml ?? '').trim()
    const draftSource = input.templateHtmlSource === 'upload' ? 'upload' : 'editor'
    templateHtml = normalizeEmailTemplateForStorage(templateHtml, draftSource)
    subject = String(input.subject ?? '').trim()
    const senderEmail = String(input.senderEmail ?? '').trim()
    const recipientsType = input.recipientsType
    if (!templateHtml) {
      throw createError({ statusCode: 400, message: 'templateHtml is required for draft test sends' })
    }
    if (!subject) {
      throw createError({ statusCode: 400, message: 'subject is required for draft test sends' })
    }
    if (!senderEmail) {
      throw createError({ statusCode: 400, message: 'senderEmail is required for draft test sends' })
    }
    if (recipientsType !== 'list' && recipientsType !== 'manual') {
      throw createError({
        statusCode: 400,
        message: 'recipientsType (list | manual) is required for draft test sends'
      })
    }

    const draft: DraftRecipientContext = {
      recipientsType,
      recipientsListId:
        typeof input.recipientsListId === 'string' ? input.recipientsListId : undefined,
      recipientsManual: Array.isArray(input.recipientsManual)
        ? input.recipientsManual
        : undefined
    }
    const contact = await previewContactForDraft(conn, draft)
    signatureContact = contact ?? null
    unsubscribeContactId = contact?._id ? String(contact._id) : undefined
    mergeRoot = composeEmailMergeRoot(contact ?? null, dynamicVariableBindings, authSnap, true)
    applyDefaultUnsubscribeMergeValue(mergeRoot, {
      dbName,
      contactId: contact?._id ? String(contact._id) : undefined,
      clientKeyHash: registryMeta.unsubscribeSigningSecret,
      crmAppUrl,
      previewPlaceholder: previewUnsubscribePlaceholder
    })
    const draftSender = {
      name: String(input.senderName ?? '').trim(),
      email: senderEmail
    }
    const wantsSelectedLoSender =
      registryMeta.allowTenantEditSender &&
      isSelectedCampaignSenderMode(input.senderMode) &&
      Boolean(draftSender.email.trim())
    useSelectedLoSender = false
    if (wantsSelectedLoSender) {
      if (!isRegisteredTenantAuthContext(auth)) {
        throw createError({ statusCode: 403, message: 'Missing or invalid tenant context' })
      }
      const allowed = await isAllowedSelectedCampaignSenderEmail(
        Contact as ContactModel,
        auth,
        draftSender.email
      )
      if (!allowed) {
        throw createError({
          statusCode: 400,
          message: 'Sender must be a loan officer profile from the tenant directory'
        })
      }
      useSelectedLoSender = true
      sender = resolveSelectedLoSender(draftSender, authSnap)
    } else {
      sender = buildSenderFromContactOwner(
        contact ?? null,
        draftSender,
        authSnap,
        variableFallback
      )
    }
    replyTo =
      buildReplyToFromContactOwner(null, authSnap) ??
      buildReplyToFromContactOwner(contact) ??
      buildReplyToFromContactOwner(null, undefined, variableFallback)
    if (!useSelectedLoSender) {
      sender = applyCampaignFromAddressMode(sender, replyTo, registryMeta.campaignFromAddressMode)
    }
  }

  const cur = mergeRoot.recipient
  const curObj =
    cur != null && typeof cur === 'object' && !Array.isArray(cur)
      ? (cur as Record<string, unknown>)
      : {}
  if (!String(curObj.email ?? '').trim()) {
    mergeRoot.recipient = { ...curObj, email: recipient }
  }

  // Same button tagging as a real send, so a click on a test email shows up in CTA Tracking.
  // Only for saved campaigns: a draft has no campaign to attach the click to.
  let htmlForSend = emailClientSafeImageHtml(templateHtml)
  if (campaignTag && registryMeta.allowTenantCtaClickTracking) {
    const tagged = applyCampaignCtaLinks(htmlForSend, savedCtaLinks)
    htmlForSend = tagged.html
    if (tagged.changed) {
      await (Campaign as CampaignModel).updateOne(
        { _id: campaignTag },
        { $set: { ctaLinks: tagged.links } }
      )
    }
  }

  const subjectRendered = mergeMustacheTemplate(testSubjectLine(subject), mergeRoot)
  const previewRendered = mergeMustacheTemplate(previewTextSource, mergeRoot)
  const htmlMerged = inlineEmailCss(
    applyEmailPreviewText(
      renderCampaignEmailHtmlForSend(htmlForSend, mergeRoot),
      previewRendered
    )
  )
  let htmlRendered =
    campaignTag && registryMeta.allowTenantCtaClickTracking
      ? rewriteCtaLinksForRedirect(
          htmlMerged,
          ctaClickUrlBuilder({
            dbName,
            campaignId: String(campaignTag),
            email: recipient,
            operatorEmail: authSnap?.email,
            secret: registryMeta.unsubscribeSigningSecret
          })
        )
      : htmlMerged

  if (registryMeta.allowTenantLoEmailSignature) {
    let loForSignature = useSelectedLoSender
      ? undefined
      : userMergeSnapshotFromContactOwner(signatureContact)
    if (useSelectedLoSender && sender.email) {
      const fromContacts = await findContactOwnerProfileByEmail(
        Contact as ContactModel,
        sender.email
      )
      const operatorEmail = String(authSnap?.email ?? '')
        .trim()
        .toLowerCase()
      const senderEmail = sender.email.trim().toLowerCase()
      const operatorIfSelf =
        operatorEmail && operatorEmail === senderEmail ? authSnap : undefined
      const campaignSnapEmail = String(campaignMergeUserSnapshot?.email ?? '')
        .trim()
        .toLowerCase()
      const campaignIfSame =
        campaignSnapEmail && campaignSnapEmail === senderEmail
          ? campaignMergeUserSnapshot
          : undefined
      const handoffNmls = nmlsFromHandoffLoDirectory(auth, sender.email)
      loForSignature = mergeUserSnapshotsForEmail(
        fromContacts,
        operatorIfSelf,
        campaignIfSame,
        variableFallback,
        handoffNmls ? { nmls: handoffNmls } : undefined
      )
    } else if (!useSelectedLoSender) {
      const handoffNmls = nmlsFromHandoffLoDirectory(auth, sender.email)
      loForSignature = mergeUserSnapshotsForEmail(
        loForSignature,
        authSnap,
        handoffNmls ? { nmls: handoffNmls } : undefined
      )
    }
    const signatureProfile = buildLoEmailSignatureProfile({
      sender,
      lo: loForSignature
    })
    if (signatureProfile) {
      htmlRendered = appendLoEmailSignature(
        htmlRendered,
        signatureProfile,
        registryMeta.loEmailSignatureHtml
      )
      try {
        htmlRendered = await hostLoEmailSignatureImagesInHtml(htmlRendered)
      } catch (err) {
        console.warn('[TestEmail] LO signature image hosting failed (Gmail needs HTTPS imgs)', err)
      }
    }
  }

  const userForTag =
    authSnap?.email?.trim() ||
    [authSnap?.firstName, authSnap?.lastName].filter(Boolean).join(' ').trim() ||
    undefined

  const headers = listUnsubscribeHeadersForContact({
    dbName,
    contactId: unsubscribeContactId,
    clientKeyHash: registryMeta.unsubscribeSigningSecret
  })

  const result = await sendCampaignOutboundEmail({
    sender: { name: sender.name || sender.email, email: sender.email },
    to: [{ email: recipient }],
    ...(replyTo ? { replyTo } : {}),
    subject: subjectRendered,
    htmlContent: htmlRendered,
    tags: ['test-email', ...(campaignTag ? [`campaign:${campaignTag}`] : [])],
    tenantId: registryMeta.brevoTenantTagValue,
    dbName,
    ...(userForTag ? { user: userForTag } : {}),
    ...(headers ? { headers } : {})
  })

  if (result.error) {
    throw createError({ statusCode: 502, message: result.error })
  }

  console.log('[TestEmail] sent', { recipient, campaignId: campaignTag, messageId: result.messageId })
  return { ok: true, messageId: result.messageId }
}
