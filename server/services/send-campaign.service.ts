import { randomUUID } from 'node:crypto'
import type { Connection } from 'mongoose'
import { getTenantClientModels, type TenantClientModels } from '../models/tenant/tenantClientModels'
import type {
  CampaignLean,
  CampaignMergeUserSnapshot,
  CampaignModel
} from '../types/tenant/campaign.model'
import type { ContactModel } from '../types/tenant/contact.model'
import type {
  CampaignRecipientInsertRow,
  CampaignRecipientLean,
  CampaignRecipientModel
} from '../types/tenant/campaignRecipient.model'
import type { EmailDynamicVariableModel } from '../types/tenant/emailDynamicVariable.model'
import type { EmailTemplateDoc, EmailTemplateModel } from '../types/tenant/emailTemplate.model'
import { materializeEmailTemplateHtmlIfNeeded } from '../utils/emailTemplate/materializeEmailTemplateHtmlIfNeeded'
import { assertCampaignEmailTemplateApprovedForSend } from '../utils/emailTemplate/assertCampaignEmailTemplateApprovedForSend'
import { emailClientSafeImageHtml } from '~~/shared/utils/emailTemplateHtmlImages'
import {
  inspectCampaignUnsubscribeSecondCheck,
  persistCampaignTemplateHtmlAfterUnsubscribeCheck
} from '../utils/emailTemplate/applyCampaignUnsubscribeSecondCheck'
import { isValidMarketingEmail, normalizeMarketingEmail } from '../helpers/marketingEmail'
import { enqueueCampaignBatch, hasActiveCampaignSendJob } from '../queue/emailQueue'
import {
  contactsByEmailForAudience,
  recipientEmailsForCampaign
} from '../utils/emailMerge/campaignAudience'
import { findUnsubscribedNormalizedEmails } from '../utils/contact/marketableContact'
import { findStatusExcludedEmails } from '../utils/campaignStatusRules/statusRuleExclusion'
import { rebuildRecipientListMembershipById } from '../utils/recipient/syncContactRecipientListMembership'
import { isCampaignLiveListAudience } from '../../shared/campaignAdvancedRecipientFilters'
import {
  applyDefaultUnsubscribeMergeValue,
  composeEmailMergeRoot,
  fetchEnabledEmailDynamicVariableBindings
} from '../utils/emailMerge/composeMergeRoot'
import { userMergeSnapshotFromDynamicVariableFallbacks } from '../utils/emailMerge/userFieldFallbacksFromDynamicBindings'
import { getRegistryConnection } from '../lib/mongoose'
import { findRegistryTenantByDbName } from '../tenant/registry-auth'
import { mergeTenantOwnerEmailScopeFilter } from '../utils/contactOwnerFilter'
import {
  applyCampaignFromAddressMode,
  buildReplyToFromContactOwner,
  buildSenderFromContactOwner,
  resolveSelectedLoSender
} from '@server/utils/email/replyToFromContactMetadata'
import { shouldUsePersistedSelectedLoSender } from '~~/shared/persistedSelectedLoSender'
import type { CampaignFromAddressMode } from '~~/shared/campaignFromAddressMode'
import { sendCampaignOutboundBatch } from './campaignOutboundEmail.service'
import { applyEmailPreviewText } from '~~/shared/emailPreviewText'
import { mergeMustacheTemplate } from '~~/shared/utils/emailTemplateMerge'
import { resolveEmailTemplateHtml } from '~~/shared/utils/emailEditorHtml'
import { renderCampaignEmailHtmlForSend } from '~~/shared/utils/renderCampaignEmailHtml'
import { applyCampaignCtaLinks, rewriteCtaLinksForRedirect } from '~~/shared/campaignCtaLinks'
import { parseAllowTenantCtaClickTracking } from '~~/shared/allowTenantCtaClickTracking'
import { parseAllowTenantLoEmailSignature } from '~~/shared/allowTenantLoEmailSignature'
import {
  appendLoEmailSignature,
  buildLoEmailSignatureProfile,
  LO_EMAIL_SIGNATURE_COMPANY
} from '~~/shared/emailLoSignature'
import {
  applyLoEmailSignatureHostedImageUrls,
  type LoEmailSignatureHostedUrls
} from '~~/shared/emailLoSignatureAssets'
import { ensureLoEmailSignatureHostedImageUrls } from './loEmailSignatureHostedImages.service'
import type { UserMergeSnapshot } from '~~/shared/utils/emailTemplateMerge'
import {
  mergeUserSnapshotsForEmail,
  userMergeSnapshotFromContactOwner
} from '../utils/emailMerge/tenantUserFromAuth'
import { findContactOwnerProfileByEmail } from '../utils/campaign/findContactOwnerProfileByEmail'
import { resolveSelectedLoSignatureSnapshot } from '../utils/campaign/resolveLoSignatureSnapshot'
import { ctaClickUrlBuilder } from '../utils/ctaClickToken'
import { inlineEmailCss } from '../utils/email/inlineEmailCss'
import { campaignBatchBrevoIdempotencyKey } from '../utils/campaignSend/campaignBatchBrevoIdempotencyKey'
import { claimCampaignRecipientBatch } from '../utils/campaignSend/claimCampaignRecipientBatch'
import { listUnsubscribeHeadersForContact } from '@server/utils/email/listUnsubscribeHeaders'
import {
  CAMPAIGN_RECIPIENT_STATUS_ABORTED,
  CAMPAIGN_RECIPIENT_STATUS_FAILED,
  CAMPAIGN_RECIPIENT_STATUS_PENDING,
  CAMPAIGN_RECIPIENT_STATUS_SENDING,
  CAMPAIGN_RECIPIENT_STATUS_SENT,
  CAMPAIGN_RECIPIENT_ABORTED_STATUSES,
  CAMPAIGN_SEND_BATCH_SIZE,
  CAMPAIGN_SEND_RECONCILE_ACK_SENDING_MS_DEFAULT,
  CAMPAIGN_SEND_STALE_SENDING_MS_DEFAULT
} from '../utils/campaignSend/constants'
import { campaignSendJobShouldSkip } from '../utils/campaignSend/campaignSendJobGuard'
import type { CampaignBatchMessageVersion } from '../utils/campaignSend/buildCampaignBrevoBatchRequest'

const MISSING_PROVIDER_MESSAGE_ID_MESSAGE =
  'Email provider did not return a message id for this recipient (partial or empty API response).'

function logSend(event: string, details: Record<string, unknown>) {
  console.log(`[SendCampaign] ${event}`, details)
}

/** Freeze selected-LO phone/NMLS while HTTP auth (AES) is still available for workers. */
async function signatureLoSnapshotForSend(input: {
  Contact: ContactModel
  campaign: CampaignLean
  auth?: unknown
  operatorUser?: CampaignMergeUserSnapshot | null
}): Promise<CampaignMergeUserSnapshot | undefined> {
  const email = String(input.campaign.sender?.email ?? '')
    .trim()
    .toLowerCase()
  if (
    !shouldUsePersistedSelectedLoSender({
      senderMode: input.campaign.senderMode,
      senderEmail: email
    })
  ) {
    return undefined
  }
  return resolveSelectedLoSignatureSnapshot({
    Contact: input.Contact as ContactModel,
    senderEmail: email,
    operatorUser: input.operatorUser ?? input.campaign.mergeUserSnapshot,
    auth: input.auth
  })
}

function logSendWarn(event: string, details: Record<string, unknown>) {
  console.warn(`[SendCampaign] ${event}`, details)
}

function logSendError(event: string, details: Record<string, unknown>) {
  console.error(`[SendCampaign] ${event}`, details)
}

function staleSendingCutoff(maxAgeMs?: number): Date {
  const staleMs = Math.max(
    60_000,
    Number(
      maxAgeMs ??
        process.env.CAMPAIGN_SEND_STALE_SENDING_MS ??
        CAMPAIGN_SEND_STALE_SENDING_MS_DEFAULT
    )
  )
  return new Date(Date.now() - staleMs)
}

function reconcileAckSendingCutoff(): Date {
  const ms = Math.max(
    60_000,
    Number(
      process.env.CAMPAIGN_SEND_RECONCILE_ACK_SENDING_MS ??
        CAMPAIGN_SEND_RECONCILE_ACK_SENDING_MS_DEFAULT
    )
  )
  return new Date(Date.now() - ms)
}

/**
 * Recover stale in-flight `sending` rows when a worker died mid-batch:
 * - Has provider message id → treat as delivered (lost DB ack after send).
 * - No message id → return to `pending` so reconcile/retry can re-send (avoids
 *   campaigns stuck forever with Pending:0 / Sending badges and no completion).
 */
export async function ackStaleInFlightSendingRecipients(
  models: TenantClientModels,
  campaignId: string
): Promise<number> {
  const { CampaignRecipient } = models
  const cutoff = reconcileAckSendingCutoff()
  const baseFilter = {
    campaign: campaignId,
    status: CAMPAIGN_RECIPIENT_STATUS_SENDING,
    updatedAt: { $lt: cutoff }
  }

  const delivered = await (CampaignRecipient as CampaignRecipientModel).updateMany(
    {
      ...baseFilter,
      brevoMessageId: { $exists: true, $nin: [null, ''] }
    },
    {
      $set: { status: CAMPAIGN_RECIPIENT_STATUS_SENT, sentAt: new Date() },
      $unset: { error: 1 }
    }
  )

  const released = await (CampaignRecipient as CampaignRecipientModel).updateMany(
    {
      ...baseFilter,
      $or: [
        { brevoMessageId: { $exists: false } },
        { brevoMessageId: null },
        { brevoMessageId: '' }
      ]
    },
    {
      $set: { status: CAMPAIGN_RECIPIENT_STATUS_PENDING },
      $unset: { error: 1, brevoMessageId: 1 }
    }
  )

  const deliveredN = delivered.modifiedCount ?? 0
  const releasedN = released.modifiedCount ?? 0
  const n = deliveredN + releasedN
  if (n > 0) {
    logSend('reconcileAckSending', {
      campaignId,
      count: n,
      delivered: deliveredN,
      releasedToPending: releasedN
    })
  }
  return n
}

export async function finalizeCampaignSendIfComplete(
  models: TenantClientModels,
  campaignId: string
): Promise<{ finalized: boolean; status?: string; pending?: number; sent?: number; failed?: number }> {
  const { Campaign, CampaignRecipient } = models
  const campaign = await (Campaign as CampaignModel)
    .findById(campaignId)
    .select('status')
    .lean<Pick<CampaignLean, 'status'> | null>()
  if (!campaign || campaign.status !== 'Sending') {
    return { finalized: false }
  }

  const [pendingCount, sentCount, failedCount] = await Promise.all([
    (CampaignRecipient as CampaignRecipientModel).countDocuments({
      campaign: campaignId,
      status: { $in: [CAMPAIGN_RECIPIENT_STATUS_PENDING, CAMPAIGN_RECIPIENT_STATUS_SENDING] }
    }),
    (CampaignRecipient as CampaignRecipientModel).countDocuments({
      campaign: campaignId,
      status: CAMPAIGN_RECIPIENT_STATUS_SENT
    }),
    (CampaignRecipient as CampaignRecipientModel).countDocuments({
      campaign: campaignId,
      status: CAMPAIGN_RECIPIENT_STATUS_FAILED
    })
  ])

  if (pendingCount > 0) {
    return { finalized: false, pending: pendingCount, sent: sentCount, failed: failedCount }
  }

  const total = sentCount + failedCount
  const newStatus = total === 0 || failedCount === total ? 'Failed' : 'Sent'
  await (Campaign as CampaignModel).updateOne(
    { _id: campaignId },
    { $set: { status: newStatus }, $unset: { scheduledAt: 1 } }
  )
  logSend('finalized', { campaignId, newStatus, sent: sentCount, failed: failedCount })
  return {
    finalized: true,
    status: newStatus,
    pending: pendingCount,
    sent: sentCount,
    failed: failedCount
  }
}

export async function clearStaleSendingRecipients(
  models: TenantClientModels,
  campaignId: string,
  recipientIds?: string[]
): Promise<number> {
  const { CampaignRecipient } = models
  const cutoff = staleSendingCutoff()
  const filter: Record<string, unknown> = {
    campaign: campaignId,
    status: CAMPAIGN_RECIPIENT_STATUS_SENDING,
    updatedAt: { $lt: cutoff }
  }
  if (recipientIds?.length) {
    filter._id = { $in: recipientIds }
  }
  const staleMs = Date.now() - cutoff.getTime()
  const res = await (CampaignRecipient as CampaignRecipientModel).updateMany(filter, {
    $set: {
      status: CAMPAIGN_RECIPIENT_STATUS_FAILED,
      error: `Send stalled longer than ${staleMs}ms (cleared for retry).`
    },
    $unset: { brevoMessageId: 1 }
  })
  return res.modifiedCount ?? 0
}

export interface ProcessBatchResult {
  campaignId: string
  campaignStatus: string
  pending: number
  sent: number
  failed: number
  aborted: number
  total: number
  done: boolean
  skipped?: boolean
  /** When false, worker must not enqueue the next page (in-flight `sending` only). */
  chainNext?: boolean
  /** Recipients claimed and processed in this job (drives page chaining). */
  processedInBatch?: number
}

function recipientBrevoParams(contact: {
  firstName?: string | null
  lastName?: string | null
} | null | undefined): Record<string, string> | undefined {
  const firstName = String(contact?.firstName ?? '').trim()
  const lastName = String(contact?.lastName ?? '').trim()
  if (!firstName && !lastName) return undefined
  return { firstName, lastName }
}

export interface BeginCampaignSendOptions {
  /** Statuses from which this transition is allowed. Default `['Draft']`. */
  allowedStatuses?: readonly string[]
  /** If set, persisted on the campaign for {{ user.* }} merge in the worker. Omit to leave the existing snapshot. */
  mergeUserSnapshot?: CampaignMergeUserSnapshot | null
  /** Campaign `status` after rollback when enqueue fails. Default `Draft`. */
  statusOnEnqueueFailure?: string
  /** Tenant HTTP auth: restricts load/update to campaigns visible under owner-email scope. Workers omit this. */
  auth?: unknown
  /**
   * `new` — rebuild recipient rows from audience (default).
   * `retry_failed` — keep delivery ledger; only resend non-`sent` rows (failed/pending).
   */
  mode?: 'new' | 'retry_failed'
  /**
   * When true (default for interactive send), if the second check must append an unsubscribe
   * footer, pause and return `needsUnsubscribeApproval` instead of enqueueing.
   * Scheduled workers set `false` to auto-append and continue.
   */
  awaitUnsubscribeApproval?: boolean
}

export type BeginCampaignSendQueuedResult = {
  ok: true
  needsUnsubscribeApproval?: false
  total: number
  valid: number
  invalid: number
  queued: number
  sent: number
  failed: number
  pending: number
  sendRunId: string
  resumed?: boolean
}

export type BeginCampaignSendApprovalResult = {
  ok: true
  needsUnsubscribeApproval: true
  campaignId: string
  campaignName: string
  subject: string
  previewHtml: string
}

export type BeginCampaignSendResult =
  | BeginCampaignSendQueuedResult
  | BeginCampaignSendApprovalResult

/**
 * Builds recipient rows, moves the campaign to Sending, and enqueues batch processing.
 * Used by the send-now API and the scheduled-send worker.
 */
export async function beginCampaignSend(
  conn: Connection,
  campaignId: string,
  options?: BeginCampaignSendOptions
): Promise<BeginCampaignSendResult> {
  const mode = options?.mode ?? 'new'
  const allowedStatuses = options?.allowedStatuses ?? ['Draft']
  const revertStatus = options?.statusOnEnqueueFailure ?? 'Draft'

  const dbName = conn.db?.databaseName
  if (!dbName) {
    throw createError({ statusCode: 500, message: 'Tenant connection has no database name' })
  }

  const models = getTenantClientModels(conn)
  const { Campaign, CampaignRecipient } = models

  const campaignScope = mergeTenantOwnerEmailScopeFilter(
    { _id: campaignId },
    options?.auth
  )

  const campaign = await (Campaign as CampaignModel)
    .findOne(campaignScope)
    .lean<CampaignLean | null>()
  if (!campaign) throw createError({ statusCode: 404, message: 'Campaign not found' })
  if (!allowedStatuses.includes(campaign.status)) {
    throw createError({ statusCode: 400, message: 'Campaign cannot be sent in its current status' })
  }

  await assertCampaignEmailTemplateApprovedForSend({
    conn,
    campaignId,
    auth: options?.auth,
    campaign
  })

  if (mode === 'new') {
    const awaitApproval = options?.awaitUnsubscribeApproval !== false
    const secondCheck = await inspectCampaignUnsubscribeSecondCheck(conn, campaign)
    if (secondCheck.footerAppended) {
      if (awaitApproval) {
        logSend('unsubscribeSecondCheck.needsApproval', {
          campaignId,
          dbName,
          templateId: secondCheck.templateId
        })
        return {
          ok: true,
          needsUnsubscribeApproval: true,
          campaignId: String(campaign._id),
          campaignName: campaign.name ?? '',
          subject: campaign.subject ?? '',
          previewHtml: secondCheck.html
        }
      }
      if (secondCheck.templateId) {
        await persistCampaignTemplateHtmlAfterUnsubscribeCheck(
          conn,
          secondCheck.templateId,
          secondCheck.html
        )
        logSend('unsubscribeSecondCheck.autoAppended', {
          campaignId,
          dbName,
          templateId: secondCheck.templateId
        })
      }
    }
  }

  const sendRunId = randomUUID()

  logSend('begin', {
    campaignId,
    dbName,
    status: campaign.status,
    mode,
    sendRunId,
    allowedStatuses: [...allowedStatuses]
  })

  if (mode === 'retry_failed') {
    const dbNameForJob = conn.db?.databaseName
    if (dbNameForJob) {
      const activeJob = await hasActiveCampaignSendJob(campaignId, dbNameForJob)
      if (!activeJob) {
        await (CampaignRecipient as CampaignRecipientModel).updateMany(
          { campaign: campaignId, status: CAMPAIGN_RECIPIENT_STATUS_SENDING },
          { $set: { status: CAMPAIGN_RECIPIENT_STATUS_PENDING }, $unset: { error: 1 } }
        )
      }
    }

    const [retryable, sentCount, failedCount] = await Promise.all([
      (CampaignRecipient as CampaignRecipientModel).countDocuments({
        campaign: campaignId,
        status: { $in: [CAMPAIGN_RECIPIENT_STATUS_PENDING, CAMPAIGN_RECIPIENT_STATUS_FAILED] }
      }),
      (CampaignRecipient as CampaignRecipientModel).countDocuments({
        campaign: campaignId,
        status: CAMPAIGN_RECIPIENT_STATUS_SENT
      }),
      (CampaignRecipient as CampaignRecipientModel).countDocuments({
        campaign: campaignId,
        status: CAMPAIGN_RECIPIENT_STATUS_FAILED
      })
    ])
    if (retryable === 0) {
      throw createError({
        statusCode: 400,
        message: 'No failed or pending recipients to retry'
      })
    }
    const inFlightSending = await (CampaignRecipient as CampaignRecipientModel).countDocuments({
      campaign: campaignId,
      status: CAMPAIGN_RECIPIENT_STATUS_SENDING
    })
    if (inFlightSending > 0) {
      throw createError({
        statusCode: 400,
        message: 'The last batch is still finishing. Try again in a few minutes.'
      })
    }

    const snap = options?.mergeUserSnapshot
    const { Contact } = models
    const signatureLoSnapshot = await signatureLoSnapshotForSend({
      Contact: Contact as ContactModel,
      campaign,
      auth: options?.auth,
      operatorUser: snap ?? campaign.mergeUserSnapshot
    })
    await (Campaign as CampaignModel).updateOne(campaignScope, {
      $set: {
        status: 'Sending',
        sendRunId,
        sendPage: 0,
        ...(snap ? { mergeUserSnapshot: snap } : {}),
        ...(signatureLoSnapshot ? { signatureLoSnapshot } : {})
      }
    })

    try {
      await enqueueCampaignBatch({ campaignId, dbName, sendRunId, page: 0 })
    } catch (e: unknown) {
      await (Campaign as CampaignModel).updateOne(campaignScope, {
        $set: { status: campaign.status }
      })
      logSendError('enqueueFailed.retry', { campaignId, dbName, error: String(e) })
      throw createError({ statusCode: 503, message: 'Failed to queue campaign emails. Try again.' })
    }

    const pending = retryable
    const total = sentCount + failedCount + pending
    logSend('queued.retry', { campaignId, dbName, sendRunId, retryable, sentCount })
    return {
      ok: true,
      total,
      valid: pending,
      invalid: 0,
      queued: pending,
      sent: sentCount,
      failed: failedCount,
      pending,
      sendRunId,
      resumed: true
    }
  }

  const inFlight = await (CampaignRecipient as CampaignRecipientModel).countDocuments({
    campaign: campaignId,
    status: {
      $in: [
        CAMPAIGN_RECIPIENT_STATUS_PENDING,
        CAMPAIGN_RECIPIENT_STATUS_SENDING
      ]
    }
  })
  if (inFlight > 0 || campaign.status === 'Sending') {
    throw createError({ statusCode: 400, message: 'Campaign has already been queued for sending' })
  }

  await (CampaignRecipient as CampaignRecipientModel).deleteMany({ campaign: campaignId })

  // Advanced Recipient Filtering: re-evaluate the filters against today's contacts right before
  // the send, so the audience is current even if a contact-change event was missed or delayed.
  if (isCampaignLiveListAudience(campaign)) {
    try {
      await rebuildRecipientListMembershipById(conn, String(campaign.recipientsListId ?? ''))
    } catch (err) {
      logSendWarn('liveAudienceRebuildFailed', {
        campaignId,
        dbName,
        error: err instanceof Error ? err.message : String(err)
      })
    }
  }

  const audienceEmails = await recipientEmailsForCampaign(conn, campaign)
  // Status automation: people whose CURRENT status is excluded never enter the send queue.
  const statusExcluded = await findStatusExcludedEmails(conn, campaignId, audienceEmails)
  const emails = statusExcluded.size
    ? audienceEmails.filter((e) => !statusExcluded.has(normalizeMarketingEmail(e)))
    : audienceEmails
  if (statusExcluded.size) {
    logSend('statusRulesExcluded', { campaignId, dbName, excluded: statusExcluded.size })
  }
  if (!emails.length) {
    throw createError({
      statusCode: 400,
      message: statusExcluded.size
        ? 'Every recipient is excluded by a status automation rule'
        : 'No recipients to send to'
    })
  }

  const valid: string[] = []
  const invalid: string[] = []
  for (const email of emails) {
    if (isValidMarketingEmail(email)) valid.push(email)
    else invalid.push(email)
  }

  const rows: CampaignRecipientInsertRow[] = [
    ...valid.map(
      (email): CampaignRecipientInsertRow => ({
        campaign: campaignId,
        email,
        status: 'pending',
        clientId: ''
      })
    ),
    ...invalid.map(
      (email): CampaignRecipientInsertRow => ({
        campaign: campaignId,
        email,
        status: 'failed',
        clientId: '',
        error: 'Invalid email address'
      })
    )
  ]

  await (CampaignRecipient as CampaignRecipientModel).insertMany(rows)

  if (valid.length === 0) {
    await (Campaign as CampaignModel).updateOne(campaignScope, {
      $set: { status: 'Failed' },
      $unset: { scheduledAt: 1 }
    })
    logSendWarn('noValidRecipients', {
      campaignId,
      dbName,
      total: emails.length,
      invalid: invalid.length
    })
    return {
      ok: true,
      total: emails.length,
      valid: 0,
      invalid: invalid.length,
      queued: 0,
      sent: 0,
      failed: invalid.length,
      pending: 0,
      sendRunId
    }
  }

  const snap = options?.mergeUserSnapshot
  const signatureLoSnapshot = await signatureLoSnapshotForSend({
    Contact: models.Contact as ContactModel,
    campaign,
    auth: options?.auth,
    operatorUser: snap ?? campaign.mergeUserSnapshot
  })
  await (Campaign as CampaignModel).updateOne(campaignScope, {
    $set: {
      status: 'Sending',
      sendRunId,
      sendPage: 0,
      ...(snap ? { mergeUserSnapshot: snap } : {}),
      ...(signatureLoSnapshot ? { signatureLoSnapshot } : {})
    },
    $unset: { scheduledAt: 1 }
  })

  try {
    await enqueueCampaignBatch({ campaignId, dbName, sendRunId, page: 0 })
  } catch (e: unknown) {
    await (CampaignRecipient as CampaignRecipientModel).deleteMany({ campaign: campaignId })
    // scheduledAt was unset when moving to Sending; a Scheduled revert without it loses the saved time.
    const restoreScheduledAt = revertStatus === 'Scheduled' && campaign.scheduledAt
    await (Campaign as CampaignModel).updateOne(campaignScope, {
      $set: {
        status: revertStatus,
        ...(restoreScheduledAt ? { scheduledAt: campaign.scheduledAt } : {})
      }
    })
    logSendError('enqueueFailed', {
      campaignId,
      dbName,
      revertStatus,
      error: e instanceof Error ? e.message : String(e)
    })
    throw createError({ statusCode: 503, message: 'Failed to queue campaign emails. Try again.' })
  }

  logSend('queued', {
    campaignId,
    dbName,
    sendRunId,
    valid: valid.length,
    invalid: invalid.length
  })

  return {
    ok: true,
    total: emails.length,
    valid: valid.length,
    invalid: invalid.length,
    queued: valid.length,
    sent: 0,
    failed: invalid.length,
    pending: valid.length,
    sendRunId
  }
}

/** Read-only progress for API polling (sending happens in the BullMQ worker). */
export async function getCampaignSendProgress(
  models: TenantClientModels,
  campaignId: string,
  auth?: unknown
): Promise<ProcessBatchResult> {
  const { Campaign, CampaignRecipient } = models
  const campaignScope = mergeTenantOwnerEmailScopeFilter({ _id: campaignId }, auth)
  const campaign = await (Campaign as CampaignModel)
    .findOne(campaignScope)
    .lean<CampaignLean | null>()
  if (!campaign) {
    throw createError({ statusCode: 404, message: 'Campaign not found' })
  }

  const counts = await countRecipientStatuses(
    CampaignRecipient as CampaignRecipientModel,
    campaignId
  )

  let campaignStatus = campaign.status
  if (counts.pending === 0) {
    const fresh = await (Campaign as CampaignModel)
      .findOne(campaignScope)
      .lean<CampaignLean | null>()
    if (fresh) campaignStatus = fresh.status
  }

  return {
    campaignId,
    campaignStatus,
    pending: counts.pending,
    sent: counts.sent,
    failed: counts.failed,
    aborted: counts.aborted,
    total: recipientStatusTotal(counts),
    done: counts.pending === 0 && campaignStatus !== 'Sending'
  }
}

export interface ProcessBatchOptions {
  sendRunId: string
  page: number
}

/**
 * Processes up to CAMPAIGN_SEND_BATCH_SIZE pending/failed recipients (BullMQ worker).
 * Uses Brevo messageVersions + idempotency key per batch (mortdash-crm ratesheet pattern).
 */
export async function processBatch(
  models: TenantClientModels,
  campaignId: string,
  options: ProcessBatchOptions
): Promise<ProcessBatchResult> {
  const { Campaign, CampaignRecipient, EmailTemplate, EmailDynamicVariable, Contact } = models
  const campaign = await (Campaign as CampaignModel)
    .findById(campaignId)
    .lean<CampaignLean | null>()
  if (!campaign) {
    throw createError({ statusCode: 404, message: 'Campaign not found' })
  }

  if (campaignSendJobShouldSkip(campaign, options.sendRunId)) {
    logSend('batch.skipped', {
      campaignId,
      sendRunId: options.sendRunId,
      campaignSendRunId: campaign.sendRunId,
      status: campaign.status
    })
    const counts = await countRecipientStatuses(
      CampaignRecipient as CampaignRecipientModel,
      campaignId
    )
    return {
      campaignId,
      campaignStatus: campaign.status,
      pending: counts.pending,
      sent: counts.sent,
      failed: counts.failed,
      aborted: counts.aborted,
      total: recipientStatusTotal(counts),
      done: counts.pending === 0,
      skipped: true
    }
  }

  let templateHtml: string | null = null
  if (campaign.emailTemplate) {
    const template = await (EmailTemplate as EmailTemplateModel)
      .findById(campaign.emailTemplate)
      .lean<EmailTemplateDoc | null>()
    if (template) {
      const rawHtml = await materializeEmailTemplateHtmlIfNeeded({
        EmailTemplate: EmailTemplate as EmailTemplateModel,
        id: String(template._id),
        htmlTemplate: template.htmlTemplate ?? template.html ?? ''
      })
      templateHtml = rawHtml
        ? resolveEmailTemplateHtml({
            htmlTemplate: rawHtml,
            css: template.css
          })
        : null
    }
  }

  const pending = await claimCampaignRecipientBatch(
    CampaignRecipient as CampaignRecipientModel,
    campaignId,
    CAMPAIGN_SEND_BATCH_SIZE
  )

  if (pending.length === 0) {
    const [sendingOnlyCount, finalized] = await Promise.all([
      (CampaignRecipient as CampaignRecipientModel).countDocuments({
        campaign: campaignId,
        status: CAMPAIGN_RECIPIENT_STATUS_SENDING
      }),
      finalizeCampaignSendIfComplete(models, campaignId)
    ])
    const counts = await countRecipientStatuses(
      CampaignRecipient as CampaignRecipientModel,
      campaignId
    )
    const campaignUpdated = await (Campaign as CampaignModel)
      .findById(campaignId)
      .lean<CampaignLean | null>()
    if (!campaignUpdated) {
      throw createError({ statusCode: 404, message: 'Campaign not found' })
    }
    if (finalized.finalized) {
      logSend('batchComplete.noPending', {
        campaignId,
        status: campaignUpdated.status,
        sent: counts.sent,
        failed: counts.failed
      })
    }
    let waitForInFlight = sendingOnlyCount > 0 && counts.pending > 0
    if (waitForInFlight) {
      const acked = await ackStaleInFlightSendingRecipients(models, campaignId)
      if (acked > 0) {
        const afterAck = await countRecipientStatuses(
          CampaignRecipient as CampaignRecipientModel,
          campaignId
        )
        counts.pending = afterAck.pending
        counts.sent = afterAck.sent
        counts.failed = afterAck.failed
        counts.aborted = afterAck.aborted
        waitForInFlight = afterAck.pending > 0
        if (!waitForInFlight) {
          await finalizeCampaignSendIfComplete(models, campaignId)
          const refreshed = await (Campaign as CampaignModel)
            .findById(campaignId)
            .lean<CampaignLean | null>()
          if (refreshed) campaignUpdated.status = refreshed.status
        }
      }
      if (waitForInFlight) {
        logSend('batchIdle.waitingSending', {
          campaignId,
          sendRunId: options.sendRunId,
          page: options.page,
          sendingOnlyCount
        })
      }
    }
    const stillQueued = counts.pending > 0
    return {
      campaignId,
      campaignStatus: campaignUpdated.status,
      pending: counts.pending,
      sent: counts.sent,
      failed: counts.failed,
      aborted: counts.aborted,
      total: recipientStatusTotal(counts),
      done: counts.pending === 0,
      chainNext: stillQueued && !waitForInFlight,
      processedInBatch: 0
    }
  }

  await clearStaleSendingRecipients(
    models,
    campaignId,
    pending.map((r) => String(r._id))
  )

  let processedInBatch: number

  logSend('batchStart', {
    campaignId,
    sendRunId: options.sendRunId,
    page: options.page,
    batchSize: pending.length,
    status: campaign.status
  })

  const pendingEmails = pending.map((r) => r.email)
  const [contactByEmail, dynamicVariableBindings, unsubscribedEmails] = await Promise.all([
    contactsByEmailForAudience(models, campaign, pendingEmails),
    fetchEnabledEmailDynamicVariableBindings(EmailDynamicVariable as EmailDynamicVariableModel),
    findUnsubscribedNormalizedEmails(Contact as ContactModel, pendingEmails)
  ])

  if (!templateHtml || !campaign.sender?.email) {
    logSendWarn('missingTemplateOrSender', {
      campaignId,
      hasTemplate: !!templateHtml,
      sender: campaign.sender?.email
    })
    await (CampaignRecipient as CampaignRecipientModel).updateMany(
      { _id: { $in: pending.map((r) => r._id) } },
      { $set: { status: CAMPAIGN_RECIPIENT_STATUS_FAILED, error: 'Missing email template or sender' } }
    )
    processedInBatch = pending.length
  } else {
    const tenantDbNameForTags = (Campaign as CampaignModel).db?.db?.databaseName
    let brevoTenantTagValue: string | undefined
    let unsubscribeSigningSecret: string | undefined
    let unsubscribeCrmAppUrl: string | undefined
    let campaignFromAddressMode: CampaignFromAddressMode = 'default'
    let ctaClickTrackingOn = false
    let loEmailSignatureOn = false
    let loEmailSignatureHtml: string | null = null
    if (tenantDbNameForTags) {
      brevoTenantTagValue = tenantDbNameForTags
      try {
        const registry = await getRegistryConnection()
        const row = await findRegistryTenantByDbName(registry, tenantDbNameForTags)
        const tid = row?.tenantId?.trim()
        if (tid) brevoTenantTagValue = tid
        if (row?.clientKeyHash) unsubscribeSigningSecret = row.clientKeyHash
        if (row?.crmAppUrl) unsubscribeCrmAppUrl = row.crmAppUrl
        if (row?.campaignFromAddressMode) campaignFromAddressMode = row.campaignFromAddressMode
        ctaClickTrackingOn = parseAllowTenantCtaClickTracking(row?.allowTenantCtaClickTracking)
        loEmailSignatureOn = parseAllowTenantLoEmailSignature(row?.allowTenantLoEmailSignature)
        loEmailSignatureHtml = row?.loEmailSignatureHtml ?? null
      } catch (err) {
        console.warn('[SendCampaign] registry lookup for Brevo tenant tag failed', {
          dbName: tenantDbNameForTags,
          err
        })
      }
    }

    const operatorUser = campaign.mergeUserSnapshot
    const variableFallback = userMergeSnapshotFromDynamicVariableFallbacks(dynamicVariableBindings)
    const storedSenderForBatch = {
      name: String(campaign.sender?.name ?? '').trim(),
      email: String(campaign.sender?.email ?? '').trim().toLowerCase()
    }
    const useSelectedLoSenderForBatch = shouldUsePersistedSelectedLoSender({
      senderMode: campaign.senderMode,
      senderEmail: storedSenderForBatch.email
    })
    let selectedLoSignatureProfile: UserMergeSnapshot | undefined
    const operatorEmailLower = String(operatorUser?.email ?? '')
      .trim()
      .toLowerCase()
    if (loEmailSignatureOn && useSelectedLoSenderForBatch && storedSenderForBatch.email) {
      const fromContacts = await findContactOwnerProfileByEmail(
        Contact as ContactModel,
        storedSenderForBatch.email
      )
      const operatorIfSelf =
        operatorEmailLower && operatorEmailLower === storedSenderForBatch.email
          ? operatorUser
          : undefined
      selectedLoSignatureProfile = mergeUserSnapshotsForEmail(
        fromContacts,
        operatorIfSelf,
        variableFallback,
        campaign.signatureLoSnapshot
      )
    }
    // Gmail strips data: / relative signature images — host once per batch to HTTPS GCS.
    let loSignatureHostedUrls: LoEmailSignatureHostedUrls | null = null
    if (loEmailSignatureOn) {
      try {
        loSignatureHostedUrls = await ensureLoEmailSignatureHostedImageUrls()
      } catch (err) {
        console.warn(
          '[SendCampaign] LO signature image hosting failed (Gmail needs HTTPS imgs)',
          err
        )
      }
    }
    const userForTag =
      operatorUser?.email?.trim() ||
      [operatorUser?.firstName, operatorUser?.lastName].filter(Boolean).join(' ').trim() ||
      undefined

    type Prepared = {
      row: CampaignRecipientLean
      version: CampaignBatchMessageVersion
      sender: { name: string; email: string }
      failed?: string
      /** Removed from this send by a status automation rule (not a delivery failure). */
      aborted?: string
    }

    // Status automation: check each queued person's CURRENT status right before they are sent.
    const statusExcluded = await findStatusExcludedEmails(
      (Campaign as CampaignModel).db,
      campaignId,
      pendingEmails
    )

    templateHtml = emailClientSafeImageHtml(templateHtml)
    // Button tagging only for tenants with the CTA click tracking permission.
    if (ctaClickTrackingOn) {
      const tagged = applyCampaignCtaLinks(templateHtml, campaign.ctaLinks)
      templateHtml = tagged.html
      if (tagged.changed) {
        await (Campaign as CampaignModel).updateOne(
          { _id: campaign._id },
          { $set: { ctaLinks: tagged.links } }
        )
        campaign.ctaLinks = tagged.links
      }
    }

    const prepared: Prepared[] = pending.map((r) => {
      const emailKey = normalizeMarketingEmail(r.email)
      const contact = emailKey ? contactByEmail.get(emailKey) : undefined
      if (
        contact?.isUnsubscribe === true ||
        (emailKey != null && emailKey !== '' && unsubscribedEmails.has(emailKey))
      ) {
        return {
          row: r,
          sender: buildSenderFromContactOwner(
            contact ?? null,
            campaign.sender,
            operatorUser,
            variableFallback
          ),
          version: { to: [{ email: r.email }], subject: '', htmlContent: '' },
          failed: 'Contact unsubscribed'
        }
      }
      const excludedBy = emailKey ? statusExcluded.get(emailKey) : undefined
      if (excludedBy) {
        return {
          row: r,
          sender: buildSenderFromContactOwner(
            contact ?? null,
            campaign.sender,
            operatorUser,
            variableFallback
          ),
          version: { to: [{ email: r.email }], subject: '', htmlContent: '' },
          aborted: `Removed by status rule: ${excludedBy}`
        }
      }
      const mergeRoot = composeEmailMergeRoot(contact ?? null, dynamicVariableBindings)
      applyDefaultUnsubscribeMergeValue(mergeRoot, {
        dbName: tenantDbNameForTags,
        contactId: contact?._id ? String(contact._id) : undefined,
        clientKeyHash: unsubscribeSigningSecret,
        crmAppUrl: unsubscribeCrmAppUrl
      })
      const toEmail = (r.email ?? '').trim()
      if (toEmail) {
        const cur = mergeRoot.recipient
        const curObj =
          cur != null && typeof cur === 'object' && !Array.isArray(cur)
            ? (cur as Record<string, unknown>)
            : {}
        if (!String(curObj.email ?? '').trim()) {
          mergeRoot.recipient = { ...curObj, email: toEmail }
        }
      }
      const subjectRendered = mergeMustacheTemplate(campaign.subject || '(No subject)', mergeRoot)
      const previewRendered = mergeMustacheTemplate(campaign.previewText || '', mergeRoot)
      const htmlMerged = inlineEmailCss(
        applyEmailPreviewText(
          renderCampaignEmailHtmlForSend(templateHtml || '', mergeRoot),
          previewRendered
        )
      )
      // Each recipient gets their own tracked address so a click names the button and the person.
      const htmlRendered =
        ctaClickTrackingOn && tenantDbNameForTags
          ? rewriteCtaLinksForRedirect(
              htmlMerged,
              ctaClickUrlBuilder({
                dbName: tenantDbNameForTags,
                campaignId: String(campaign._id),
                email: r.email ?? '',
                operatorEmail: operatorUser?.email,
                secret: unsubscribeSigningSecret
              })
            )
          : htmlMerged
      const name =
        [contact?.firstName, contact?.lastName].filter(Boolean).join(' ').trim() || undefined
      const params = recipientBrevoParams(contact)
      const replyTo = buildReplyToFromContactOwner(contact, operatorUser, variableFallback)
      const storedSender = storedSenderForBatch
      // Honor DB `selected` even if the registry toggle was later turned off.
      const useSelectedLoSender = useSelectedLoSenderForBatch
      const sender = useSelectedLoSender
        ? resolveSelectedLoSender(storedSender, operatorUser)
        : applyCampaignFromAddressMode(
            buildSenderFromContactOwner(contact, campaign.sender, operatorUser, variableFallback),
            replyTo,
            campaignFromAddressMode
          )
      let htmlContent = htmlRendered
      if (loEmailSignatureOn) {
        const senderEmailLower = String(sender.email ?? '')
          .trim()
          .toLowerCase()
        const operatorIfFrom =
          operatorEmailLower &&
          senderEmailLower &&
          operatorEmailLower === senderEmailLower
            ? operatorUser
            : undefined
        // Contact metadata often has NMLS but not phone — fill gaps from the campaign
        // operator snapshot (Retail handoff phone captured at create) when From is self.
        const loForSignature = useSelectedLoSender
          ? selectedLoSignatureProfile
          : mergeUserSnapshotsForEmail(
              userMergeSnapshotFromContactOwner(contact),
              operatorIfFrom,
              variableFallback
            )
        const signatureProfile = buildLoEmailSignatureProfile({
          sender,
          lo: loForSignature
        })
        if (signatureProfile) {
          htmlContent = appendLoEmailSignature(
            htmlRendered,
            signatureProfile,
            loEmailSignatureHtml
          )
          if (loSignatureHostedUrls) {
            htmlContent = applyLoEmailSignatureHostedImageUrls(
              htmlContent,
              loSignatureHostedUrls,
              LO_EMAIL_SIGNATURE_COMPANY
            )
          }
        }
      }
      const headers = listUnsubscribeHeadersForContact({
        dbName: tenantDbNameForTags,
        contactId: contact?._id ? String(contact._id) : undefined,
        clientKeyHash: unsubscribeSigningSecret
      })
      return {
        row: r,
        sender,
        version: {
          to: [{ email: r.email, ...(name ? { name } : {}) }],
          subject: subjectRendered,
          htmlContent,
          ...(params ? { params } : {}),
          ...(replyTo ? { replyTo } : {}),
          ...(headers ? { headers } : {})
        }
      }
    })

    processedInBatch = pending.length

    const toSend = prepared.filter((p) => !p.failed && !p.aborted)

    function senderGroupKey(sender: { name: string; email: string }): string {
      return `${sender.email.trim().toLowerCase()}|${sender.name.trim()}`
    }

    function batchGroupKey(p: Prepared): string {
      const rt = p.version.replyTo
      if (rt?.email?.includes('@')) {
        return `reply|${rt.email.trim().toLowerCase()}|${rt.name.trim()}`
      }
      return `sender|${senderGroupKey(p.sender)}`
    }

    const senderGroups = new Map<string, Prepared[]>()
    for (const p of toSend) {
      const key = batchGroupKey(p)
      const group = senderGroups.get(key)
      if (group) group.push(p)
      else senderGroups.set(key, [p])
    }

    const messageIdsByRowId = new Map<string, string | null>()
    let batchError: string | undefined

    for (const [, group] of senderGroups) {
      const idempotencyKey = campaignBatchBrevoIdempotencyKey({
        campaignId,
        sendRunId: options.sendRunId,
        page: options.page,
        recipientRowIds: group.map((p) => String(p.row._id))
      })

      const batchResult = await sendCampaignOutboundBatch({
        sender: group[0]!.sender,
        messageVersions: group.map((p) => p.version),
        tags: [`campaign:${campaignId}`],
        idempotencyKey,
        ...(tenantDbNameForTags ? { dbName: tenantDbNameForTags } : {}),
        ...(brevoTenantTagValue ? { tenantId: brevoTenantTagValue } : {}),
        ...(userForTag ? { user: userForTag } : {})
      })

      if (batchResult.error && !batchError) batchError = batchResult.error

      for (let i = 0; i < group.length; i++) {
        const p = group[i]
        if (!p) continue
        messageIdsByRowId.set(String(p.row._id), batchResult.messageIds[i] ?? null)
      }
    }

    const batchResult = { error: batchError }

    const ops: Parameters<CampaignRecipientModel['bulkWrite']>[0] = []

    for (const p of prepared) {
      if (p.aborted) {
        ops.push({
          updateOne: {
            filter: { _id: p.row._id },
            update: { $set: { status: CAMPAIGN_RECIPIENT_STATUS_ABORTED, error: p.aborted } }
          }
        })
        continue
      }
      if (p.failed) {
        ops.push({
          updateOne: {
            filter: { _id: p.row._id },
            update: { $set: { status: CAMPAIGN_RECIPIENT_STATUS_FAILED, error: p.failed } }
          }
        })
      }
    }

    if (batchResult.error) {
      for (const p of toSend) {
        ops.push({
          updateOne: {
            filter: { _id: p.row._id },
            update: { $set: { status: CAMPAIGN_RECIPIENT_STATUS_FAILED, error: batchResult.error } }
          }
        })
      }
    } else {
      for (const p of toSend) {
        const raw = messageIdsByRowId.get(String(p.row._id))
        const trimmed = raw && String(raw).trim() ? String(raw).trim() : ''
        if (trimmed) {
          ops.push({
            updateOne: {
              filter: { _id: p.row._id },
              update: {
                $set: {
                  status: CAMPAIGN_RECIPIENT_STATUS_SENT,
                  sentAt: new Date(),
                  brevoMessageId: trimmed
                }
              }
            }
          })
        } else {
          ops.push({
            updateOne: {
              filter: { _id: p.row._id },
              update: {
                $set: {
                  status: CAMPAIGN_RECIPIENT_STATUS_FAILED,
                  error: MISSING_PROVIDER_MESSAGE_ID_MESSAGE
                }
              }
            }
          })
        }
      }
    }

    if (ops.length) {
      await (CampaignRecipient as CampaignRecipientModel).bulkWrite(ops, { ordered: false })
    }

    await (Campaign as CampaignModel).updateOne(
      { _id: campaignId },
      { $set: { sendPage: options.page } }
    )
  }

  const counts = await countRecipientStatuses(
    CampaignRecipient as CampaignRecipientModel,
    campaignId
  )

  if (counts.pending === 0) {
    await finalizeCampaignSendIfComplete(models, campaignId)
  }

  const campaignUpdated = await (Campaign as CampaignModel)
    .findById(campaignId)
    .lean<CampaignLean | null>()
  if (!campaignUpdated) {
    throw createError({ statusCode: 404, message: 'Campaign not found' })
  }

  const hasNext = counts.pending > 0

  logSend('batchDone', {
    campaignId,
    sendRunId: options.sendRunId,
    page: options.page,
    pending: counts.pending,
    sent: counts.sent,
    failed: counts.failed,
    campaignStatus: campaignUpdated.status,
    hasNext
  })

  return {
    campaignId,
    campaignStatus: campaignUpdated.status,
    pending: counts.pending,
    sent: counts.sent,
    failed: counts.failed,
    aborted: counts.aborted,
    total: recipientStatusTotal(counts),
    done: !hasNext,
    chainNext: hasNext,
    processedInBatch
  }
}

async function countRecipientStatuses(
  CampaignRecipient: CampaignRecipientModel,
  campaignId: string
): Promise<{ pending: number; sent: number; failed: number; aborted: number }> {
  const [pending, sent, failed, aborted] = await Promise.all([
    CampaignRecipient.countDocuments({
      campaign: campaignId,
      status: { $in: [CAMPAIGN_RECIPIENT_STATUS_PENDING, CAMPAIGN_RECIPIENT_STATUS_SENDING] }
    }),
    CampaignRecipient.countDocuments({
      campaign: campaignId,
      status: CAMPAIGN_RECIPIENT_STATUS_SENT
    }),
    CampaignRecipient.countDocuments({
      campaign: campaignId,
      status: CAMPAIGN_RECIPIENT_STATUS_FAILED
    }),
    CampaignRecipient.countDocuments({
      campaign: campaignId,
      status: { $in: [...CAMPAIGN_RECIPIENT_ABORTED_STATUSES] }
    })
  ])
  return { pending, sent, failed, aborted }
}

function recipientStatusTotal(counts: {
  pending: number
  sent: number
  failed: number
  aborted: number
}): number {
  return counts.pending + counts.sent + counts.failed + counts.aborted
}
