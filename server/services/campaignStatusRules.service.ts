import { randomUUID } from 'node:crypto'
import type { Connection } from 'mongoose'
import mongoose from 'mongoose'
import { isValidMarketingEmail, normalizeMarketingEmail } from '@server/helpers/marketingEmail'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import { enqueueCampaignBatch, hasActiveCampaignSendJob } from '@server/queue/emailQueue'
import type { CampaignLean, CampaignModel } from '@server/types/tenant/campaign.model'
import type { CampaignRecipientModel } from '@server/types/tenant/campaignRecipient.model'
import type { CampaignStatusRuleModel } from '@server/types/tenant/campaignStatusRule.model'
import type { ContactLean, ContactModel } from '@server/types/tenant/contact.model'
import {
  CAMPAIGN_RECIPIENT_ABORTED_STATUSES,
  CAMPAIGN_RECIPIENT_STATUS_ABORTED,
  CAMPAIGN_RECIPIENT_STATUS_FAILED,
  CAMPAIGN_RECIPIENT_STATUS_PENDING
} from '@server/utils/campaignSend/constants'
import { MARKETABLE_CONTACT_BASE } from '@server/utils/contact/marketableContact'
import { mergeContactOwnerScopeFilter } from '@server/utils/contactOwnerFilter'
import { assertCampaignEmailTemplateApprovedForSend } from '@server/utils/emailTemplate/assertCampaignEmailTemplateApprovedForSend'
import { isStatusCampaignRulesActiveForConnection } from '@server/utils/campaignStatusRules/statusCampaignRulesFeature'
import {
  loadEnabledStatusRules,
  type EngineStatusRule
} from '@server/utils/campaignStatusRules/statusRuleLoader'
import {
  slimStatusContact,
  type StatusContactSlim
} from '@server/utils/campaignStatusRules/statusRuleExclusion'
import {
  STATUS_RULE_ACTIVE_SEND_STATUSES,
  STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES,
  findExcludingRule,
  isContactEligibleForEnrollRule,
  loanStatusKeysForStatusRuleTokens,
  matchingEnrollRules
} from '~~/shared/campaignStatusRules'
import { finalizeCampaignSendIfComplete } from './send-campaign.service'

const EMAIL_CHUNK = 1000
const CONTACT_PAGE = 500
/** Rows that can never succeed by retrying; closed out so they cannot crowd out new enrollments. */
const PERMANENT_FAILURE_ERRORS = ['Invalid email address', 'Contact unsubscribed']

function log(event: string, details: Record<string, unknown>) {
  console.log(`[StatusRules] ${event}`, details)
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

async function recordRuleRun(conn: Connection, ruleId: string, error: string): Promise<void> {
  const { CampaignStatusRule } = getTenantClientModels(conn)
  try {
    await (CampaignStatusRule as CampaignStatusRuleModel).updateOne(
      { _id: ruleId },
      { $set: { lastRunAt: new Date(), lastError: error } }
    )
  } catch (err) {
    log('recordRuleRun.failed', { ruleId, err: err instanceof Error ? err.message : String(err) })
  }
}

/**
 * Re-opens an automation campaign for sending after new recipients were queued.
 * Draft / Sent / Failed → Sending (new run). Sending → make sure a job exists. Paused / Stopped /
 * Scheduled are left alone: the people wait in the queue until the owner resumes.
 */
export async function startEnrolledCampaignSend(
  conn: Connection,
  campaignId: string
): Promise<{ started: boolean }> {
  const dbName = conn.db?.databaseName
  if (!dbName) return { started: false }
  const models = getTenantClientModels(conn)
  const { Campaign, CampaignRecipient } = models

  const campaign = await (Campaign as CampaignModel)
    .findById(campaignId)
    .select('status sendRunId')
    .lean<Pick<CampaignLean, 'status' | 'sendRunId'> | null>()
  if (!campaign) return { started: false }

  const pending = await (CampaignRecipient as CampaignRecipientModel).countDocuments({
    campaign: campaignId,
    status: CAMPAIGN_RECIPIENT_STATUS_PENDING
  })
  if (pending === 0) return { started: false }

  if (campaign.status === 'Sending') {
    const runId = String(campaign.sendRunId ?? '')
    if (runId && !(await hasActiveCampaignSendJob(campaignId, dbName))) {
      await enqueueCampaignBatch({ campaignId, dbName, sendRunId: runId, page: 0 })
      return { started: true }
    }
    return { started: false }
  }

  if (!['Draft', 'Sent', 'Failed'].includes(campaign.status)) return { started: false }

  // Old rows that can never be delivered must not sit ahead of the new people in the queue.
  await (CampaignRecipient as CampaignRecipientModel).updateMany(
    {
      campaign: campaignId,
      status: CAMPAIGN_RECIPIENT_STATUS_FAILED,
      error: { $in: PERMANENT_FAILURE_ERRORS }
    },
    { $set: { status: CAMPAIGN_RECIPIENT_STATUS_ABORTED } }
  )

  const sendRunId = randomUUID()
  const flipped = await (Campaign as CampaignModel).findOneAndUpdate(
    { _id: campaignId, status: campaign.status },
    { $set: { status: 'Sending', sendRunId, sendPage: 0 }, $unset: { scheduledAt: 1 } }
  )
  // Another worker re-opened it first; that worker enqueues the run.
  if (!flipped) return { started: false }

  try {
    await enqueueCampaignBatch({ campaignId, dbName, sendRunId, page: 0 })
  } catch (err) {
    await (Campaign as CampaignModel).updateOne(
      { _id: campaignId, sendRunId },
      { $set: { status: campaign.status } }
    )
    log('start.enqueueFailed', { campaignId, err: err instanceof Error ? err.message : String(err) })
    return { started: false }
  }
  log('start', { campaignId, sendRunId, pending })
  return { started: true }
}

export type EnrollResult = { added: number; reopened: number; skipped?: string }

/**
 * Adds people to a campaign's send queue (once per campaign: someone who already received it or
 * is already queued is left alone; someone removed earlier is re-queued) and starts sending.
 */
export async function enrollEmailsIntoCampaign(
  conn: Connection,
  campaignId: string,
  emails: readonly string[]
): Promise<EnrollResult> {
  const models = getTenantClientModels(conn)
  const { Campaign, CampaignRecipient } = models

  if (!mongoose.isValidObjectId(campaignId)) return { added: 0, reopened: 0, skipped: 'Campaign not found' }
  const campaign = await (Campaign as CampaignModel)
    .findById(campaignId)
    .select('status emailTemplate sender')
    .lean<Pick<CampaignLean, 'status' | 'emailTemplate' | 'sender'> | null>()
  if (!campaign) return { added: 0, reopened: 0, skipped: 'Campaign not found' }
  if (campaign.status === 'Scheduled') {
    return { added: 0, reopened: 0, skipped: 'Campaign is scheduled; unschedule it to use it in a rule' }
  }
  if (!(STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES as readonly string[]).includes(campaign.status)) {
    return { added: 0, reopened: 0, skipped: `Campaign status ${campaign.status} cannot receive contacts` }
  }
  if (!campaign.emailTemplate || !campaign.sender?.email) {
    return { added: 0, reopened: 0, skipped: 'Campaign has no email template or sender' }
  }
  try {
    await assertCampaignEmailTemplateApprovedForSend({ conn, campaignId, campaign })
  } catch (err) {
    const message = (err as { message?: string })?.message ?? 'Email template is not approved for sending'
    return { added: 0, reopened: 0, skipped: message }
  }

  const valid = [
    ...new Set(
      emails.map((e) => normalizeMarketingEmail(e)).filter((e) => e && isValidMarketingEmail(e))
    )
  ]
  let added = 0
  let reopened = 0
  for (const part of chunk(valid, EMAIL_CHUNK)) {
    const existing = await (CampaignRecipient as CampaignRecipientModel)
      .find({ campaign: campaignId, email: { $in: part } })
      .select('email status')
      .lean<Array<{ _id: mongoose.Types.ObjectId; email: string; status?: string }>>()
    const byEmail = new Map(existing.map((r) => [normalizeMarketingEmail(r.email), r]))

    const toInsert = part.filter((e) => !byEmail.has(e))
    if (toInsert.length) {
      try {
        const res = await (CampaignRecipient as CampaignRecipientModel).insertMany(
          toInsert.map((email) => ({
            campaign: campaignId,
            email,
            status: CAMPAIGN_RECIPIENT_STATUS_PENDING,
            clientId: ''
          })),
          { ordered: false }
        )
        added += res.length
      } catch (err) {
        // A concurrent enrollment inserted the same email first: the unique index keeps it single.
        const inserted = (err as { insertedDocs?: unknown[] }).insertedDocs?.length ?? 0
        added += inserted
        const code = (err as { code?: number }).code
        if (code !== 11000 && !String((err as Error)?.message).includes('E11000')) throw err
      }
    }

    const abortedIds = existing
      .filter((r) => (CAMPAIGN_RECIPIENT_ABORTED_STATUSES as readonly string[]).includes(String(r.status)))
      .map((r) => r._id)
    if (abortedIds.length) {
      const res = await (CampaignRecipient as CampaignRecipientModel).updateMany(
        { _id: { $in: abortedIds } },
        { $set: { status: CAMPAIGN_RECIPIENT_STATUS_PENDING }, $unset: { error: 1, sentAt: 1, brevoMessageId: 1 } }
      )
      reopened += res.modifiedCount ?? 0
    }
  }

  if (added + reopened > 0) await startEnrolledCampaignSend(conn, campaignId)
  return { added, reopened }
}

/**
 * Removes people from queued sends: for every active campaign an exclude rule protects, a still
 * `pending` recipient whose CURRENT status is excluded is marked aborted. Already sent or
 * in-flight rows are never touched.
 */
export async function abortPendingForExcludedContacts(
  conn: Connection,
  rules: readonly EngineStatusRule[],
  contacts: readonly StatusContactSlim[]
): Promise<number> {
  if (!contacts.length || !rules.some((r) => r.kind === 'exclude')) return 0
  const { Campaign, CampaignRecipient } = getTenantClientModels(conn)
  const campaigns = await (Campaign as CampaignModel)
    .find({ status: { $in: [...STATUS_RULE_ACTIVE_SEND_STATUSES] } })
    .select('_id status')
    .lean<Array<Pick<CampaignLean, '_id' | 'status'>>>()
  if (!campaigns.length) return 0

  const groups = new Map<string, { campaignId: string; ruleName: string; emails: string[] }>()
  for (const contact of contacts) {
    if (!contact.email || !contact.loanStatusKey) continue
    for (const campaign of campaigns) {
      const campaignId = String(campaign._id)
      const rule = findExcludingRule(rules, campaignId, contact.loanStatusKey, contact.ownerEmail)
      if (!rule) continue
      const key = `${campaignId}|${rule.id}`
      const group = groups.get(key) ?? { campaignId, ruleName: rule.name, emails: [] }
      group.emails.push(contact.email)
      groups.set(key, group)
    }
  }

  let aborted = 0
  const touched = new Set<string>()
  for (const group of groups.values()) {
    for (const part of chunk(group.emails, EMAIL_CHUNK)) {
      const res = await (CampaignRecipient as CampaignRecipientModel).updateMany(
        { campaign: group.campaignId, email: { $in: part }, status: CAMPAIGN_RECIPIENT_STATUS_PENDING },
        {
          $set: {
            status: CAMPAIGN_RECIPIENT_STATUS_ABORTED,
            error: `Removed by status rule: ${group.ruleName}`
          }
        }
      )
      const n = res.modifiedCount ?? 0
      if (n > 0) touched.add(group.campaignId)
      aborted += n
    }
  }

  // A send whose queue just emptied must be closed out even if no worker job is left to do it.
  const models = getTenantClientModels(conn)
  for (const campaignId of touched) {
    const c = campaigns.find((x) => String(x._id) === campaignId)
    if (c?.status === 'Sending') await finalizeCampaignSendIfComplete(models, campaignId)
  }
  if (aborted > 0) log('removed', { aborted, campaigns: touched.size })
  return aborted
}

/**
 * Applies every enabled rule to one contact's CURRENT status: removes them from queued sends they
 * are now excluded from, and enrolls them into campaigns whose rule they just entered.
 */
export async function applyStatusRulesForContact(
  conn: Connection,
  contactId: string
): Promise<void> {
  if (!mongoose.isValidObjectId(contactId)) return
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return
  const rules = await loadEnabledStatusRules(conn)
  if (!rules.length) return

  const { Contact } = getTenantClientModels(conn)
  const contact = await (Contact as ContactModel)
    .findById(contactId)
    .select('email loanStatusKey loanStatusUpdatedAt loanStatusChangedAt isUnsubscribe deletedAt metadata.ownerEmail')
    .lean<ContactLean | null>()
  if (!contact || contact.deletedAt || !contact.loanStatusKey) return

  const slim = slimStatusContact(contact)
  await abortPendingForExcludedContacts(conn, rules, [slim])

  if (contact.isUnsubscribe === true) return
  for (const rule of matchingEnrollRules(rules, slim.loanStatusKey, slim.ownerEmail)) {
    if (!isContactEligibleForEnrollRule(rule, contact)) continue
    if (findExcludingRule(rules, rule.campaignId!, slim.loanStatusKey, slim.ownerEmail)) continue
    try {
      const res = await enrollEmailsIntoCampaign(conn, rule.campaignId!, [slim.email])
      await recordRuleRun(conn, rule.id, res.skipped ?? '')
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      log('enroll.failed', { ruleId: rule.id, message })
      await recordRuleRun(conn, rule.id, message)
    }
  }
}

/** Fire-and-forget: never lets a rule problem break inbound contact processing. */
export function scheduleStatusRulesForContacts(conn: Connection, contactIds: readonly string[]): void {
  for (const id of contactIds) {
    void applyStatusRulesForContact(conn, id).catch((err) => {
      log('apply.failed', { contactId: id, err: err instanceof Error ? err.message : String(err) })
    })
  }
}

async function forEachContactPage(
  conn: Connection,
  query: Record<string, unknown>,
  handle: (contacts: ContactLean[]) => Promise<void>
): Promise<void> {
  const { Contact } = getTenantClientModels(conn)
  let lastId: mongoose.Types.ObjectId | null = null
  for (;;) {
    const page: ContactLean[] = await (Contact as ContactModel)
      .find(lastId ? { $and: [query, { _id: { $gt: lastId } }] } : query)
      .sort({ _id: 1 })
      .limit(CONTACT_PAGE)
      .select('email loanStatusKey loanStatusUpdatedAt loanStatusChangedAt metadata.ownerEmail')
      .lean<ContactLean[]>()
    if (!page.length) return
    await handle(page)
    lastId = page[page.length - 1]!._id
    if (page.length < CONTACT_PAGE) return
  }
}

export type ReconcileStatusRulesResult = { enrolled: number; reopened: number; removed: number }

/**
 * Brings every rule in line with the latest synced statuses: catches status changes whose event
 * was missed or arrived in a bulk sync. Safe to run any time and as often as wanted (a person is
 * queued once per campaign; an already-removed person is not removed twice).
 */
export async function reconcileStatusRulesForConnection(
  conn: Connection
): Promise<ReconcileStatusRulesResult> {
  const result: ReconcileStatusRulesResult = { enrolled: 0, reopened: 0, removed: 0 }
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return result
  const rules = await loadEnabledStatusRules(conn)
  if (!rules.length) return result

  // 1) Removal first, so nobody excluded is enrolled or sent in the same pass.
  const excludeKeys = loanStatusKeysForStatusRuleTokens(
    rules.filter((r) => r.kind === 'exclude').flatMap((r) => [...r.statuses])
  )
  if (excludeKeys.length) {
    await forEachContactPage(
      conn,
      { deletedAt: null, loanStatusKey: { $in: excludeKeys } },
      async (contacts) => {
        result.removed += await abortPendingForExcludedContacts(
          conn,
          rules,
          contacts.map(slimStatusContact)
        )
      }
    )
  }

  // 2) Enrollment.
  for (const rule of rules.filter((r) => r.kind === 'enroll' && r.campaignId)) {
    if (!rule.includeExisting && !rule.enabledAt) continue
    const keys = loanStatusKeysForStatusRuleTokens(rule.statuses)
    if (!keys.length) continue
    const base: Record<string, unknown> = {
      ...MARKETABLE_CONTACT_BASE,
      loanStatusKey: { $in: keys },
      ...(rule.includeExisting ? {} : { loanStatusChangedAt: { $gte: rule.enabledAt } })
    }
    const query = mergeContactOwnerScopeFilter(base, [...(rule.contactOwnerEmails ?? [])])
    let lastError = ''
    await forEachContactPage(conn, query, async (contacts) => {
      const emails = contacts
        .filter(
          (c) => !findExcludingRule(rules, rule.campaignId!, c.loanStatusKey, slimStatusContact(c).ownerEmail)
        )
        .map((c) => normalizeMarketingEmail(c.email))
      if (!emails.length) return
      const res = await enrollEmailsIntoCampaign(conn, rule.campaignId!, emails)
      result.enrolled += res.added
      result.reopened += res.reopened
      if (res.skipped) lastError = res.skipped
    })
    await recordRuleRun(conn, rule.id, lastError)
    // Self-heal: queued people on a campaign that is idle (a missed start) are started now.
    await startEnrolledCampaignSend(conn, rule.campaignId!)
  }

  if (result.enrolled || result.reopened || result.removed) log('reconcile', { ...result })
  return result
}
