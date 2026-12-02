import type { Connection, Model } from 'mongoose'
import mongoose from 'mongoose'
import { isValidMarketingEmail, normalizeMarketingEmail } from '@server/helpers/marketingEmail'
import { MANUAL_RECIPIENT_SOURCE_STATUS_RULE } from '@server/models/tenant/ManualRecipients'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { CampaignLean, CampaignModel } from '@server/types/tenant/campaign.model'
import type { CampaignRecipientModel } from '@server/types/tenant/campaignRecipient.model'
import type { CampaignStatusRuleModel } from '@server/types/tenant/campaignStatusRule.model'
import type { ContactLean, ContactModel } from '@server/types/tenant/contact.model'
import type {
  ManualRecipientInsertManyCast,
  ManualRecipientLean,
  ManualRecipientModel
} from '@server/types/tenant/manualRecipient.model'
import {
  CAMPAIGN_RECIPIENT_STATUS_ABORTED,
  CAMPAIGN_RECIPIENT_STATUS_PENDING
} from '@server/utils/campaignSend/constants'
import { MARKETABLE_CONTACT_BASE } from '@server/utils/contact/marketableContact'
import { mergeContactOwnerScopeFilter } from '@server/utils/contactOwnerFilter'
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
  findExcludingRule,
  isContactEligibleForEnrollRule,
  loanStatusKeyMatchesStatusRuleTokens,
  loanStatusKeysForStatusRuleTokens,
  matchingEnrollRules,
  statusRuleCampaignBlockReason
} from '~~/shared/campaignStatusRules'
import { finalizeCampaignSendIfComplete } from './send-campaign.service'

/**
 * Status automation only changes WHO is in a campaign: it adds people to a Draft campaign's
 * recipient list (enroll) and takes them out again (remove). It never sends. The owner reviews the
 * recipients and sends the campaign by hand, exactly like any other campaign.
 */

const CHUNK = 1000
const CONTACT_PAGE = 500
/** How many contacts are processed at once when a batch of inbound events arrives. */
const APPLY_CONCURRENCY = 4

type OptOutModel = Model<{ campaign: unknown; contact: unknown }>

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

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err)
}

/** Adds to a rule's running totals. Never throws: a counter must not fail a rule run. */
async function addRuleCounts(
  conn: Connection,
  ruleId: string,
  counts: { enrolled?: number; removed?: number }
): Promise<void> {
  const inc: Record<string, number> = {}
  if (counts.enrolled) inc.totalEnrolled = counts.enrolled
  if (counts.removed) inc.totalRemoved = counts.removed
  if (!Object.keys(inc).length) return
  const { CampaignStatusRule } = getTenantClientModels(conn)
  try {
    await (CampaignStatusRule as CampaignStatusRuleModel).updateOne({ _id: ruleId }, { $inc: inc })
  } catch (err) {
    log('addRuleCounts.failed', { ruleId, err: errorText(err) })
  }
}

/** Why the campaign a rule feeds cannot receive people, or `null` when it can. */
async function campaignBlockReasonForRule(
  conn: Connection,
  campaignId: string
): Promise<string | null> {
  if (!mongoose.isValidObjectId(campaignId)) return 'Campaign not found'
  const { Campaign } = getTenantClientModels(conn)
  const campaign = await (Campaign as CampaignModel)
    .findById(campaignId)
    .select('status recipientsType recipientsListId liveListAudience')
    .lean<Pick<
      CampaignLean,
      'status' | 'recipientsType' | 'recipientsListId' | 'liveListAudience'
    > | null>()
  if (!campaign) return 'Campaign not found'
  return statusRuleCampaignBlockReason(campaign)
}

/** A contact to add to a campaign. */
export type EnrollTarget = { id: string; email: string }
export type EnrollResult = { added: number; skipped?: string }

/**
 * Adds people to a Draft campaign's recipient list. Already-listed people are left alone (the
 * list is unique per campaign and contact), so this is safe to repeat. A campaign that is not a
 * Draft, is scheduled, or uses a live filtered list is skipped with a plain-language reason.
 * People the owner took out of this campaign by hand (opt-outs) are never added back.
 */
export async function enrollContactsIntoCampaign(
  conn: Connection,
  campaignId: string,
  targets: readonly EnrollTarget[],
  ruleId?: string
): Promise<EnrollResult> {
  // Never change a campaign unless the tenant's Status Automation permission is on.
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return { added: 0 }
  const { Campaign, ManualRecipient, CampaignStatusRuleOptOut } = getTenantClientModels(conn)

  if (!mongoose.isValidObjectId(campaignId)) return { added: 0, skipped: 'Campaign not found' }
  const campaign = await (Campaign as CampaignModel)
    .findById(campaignId)
    .select('status recipientsType recipientsListId liveListAudience')
    .lean<Pick<
      CampaignLean,
      'status' | 'recipientsType' | 'recipientsListId' | 'liveListAudience'
    > | null>()
  if (!campaign) return { added: 0, skipped: 'Campaign not found' }
  const blocked = statusRuleCampaignBlockReason(campaign)
  if (blocked) return { added: 0, skipped: blocked }

  const seen = new Set<string>()
  const people = targets.filter((t) => {
    if (!mongoose.isValidObjectId(t.id) || seen.has(t.id)) return false
    if (!isValidMarketingEmail(normalizeMarketingEmail(t.email))) return false
    seen.add(t.id)
    return true
  })

  let added = 0
  for (const part of chunk(people, CHUNK)) {
    const ids = part.map((p) => new mongoose.Types.ObjectId(p.id))
    const existing = await (ManualRecipient as ManualRecipientModel)
      .find({ campaign: campaignId, contact: { $in: ids } })
      .select('contact')
      .lean<Array<Pick<ManualRecipientLean, 'contact'>>>()
    const listed = new Set(existing.map((r) => String(r.contact)))
    const optedOut = new Set(
      (
        await (CampaignStatusRuleOptOut as unknown as OptOutModel)
          .find({ campaign: campaignId, contact: { $in: ids } })
          .select('contact')
          .lean<Array<{ contact: unknown }>>()
      ).map((r) => String(r.contact))
    )
    const missing = ids.filter((id) => !listed.has(String(id)) && !optedOut.has(String(id)))
    if (!missing.length) continue
    try {
      const res = await (ManualRecipient as ManualRecipientModel).insertMany(
        missing.map((contact) => ({
          campaign: campaignId,
          contact,
          clientId: '',
          source: MANUAL_RECIPIENT_SOURCE_STATUS_RULE
        })) as unknown as ManualRecipientInsertManyCast[],
        { ordered: false }
      )
      added += res.length
    } catch (err) {
      // A concurrent enrollment listed the same person first: the unique index keeps it single.
      added += (err as { insertedDocs?: unknown[] }).insertedDocs?.length ?? 0
      const code = (err as { code?: number }).code
      if (code !== 11000 && !String((err as Error)?.message).includes('E11000')) throw err
    }
  }
  if (added > 0) {
    log('enrolled', { campaignId, added, ruleId })
    if (ruleId) await addRuleCounts(conn, ruleId, { enrolled: added })
  }
  return { added }
}

/**
 * Takes people out of campaigns that an exclude rule protects, using each person's CURRENT status:
 * - Draft campaigns: removed from the recipient list.
 * - Campaigns already sending / paused / stopped: a still `pending` queued row is aborted.
 * Emails already sent, or in flight, are never touched.
 */
export async function removeExcludedContactsFromCampaigns(
  conn: Connection,
  rules: readonly EngineStatusRule[],
  contacts: readonly StatusContactSlim[]
): Promise<number> {
  if (!contacts.length || !rules.some((r) => r.kind === 'exclude')) return 0
  // Never change a campaign unless the tenant's Status Automation permission is on.
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return 0
  const { Campaign, CampaignRecipient, ManualRecipient } = getTenantClientModels(conn)
  const campaigns = await (Campaign as CampaignModel)
    .find({ status: { $in: ['Draft', ...STATUS_RULE_ACTIVE_SEND_STATUSES] } })
    .select('_id status')
    .lean<Array<Pick<CampaignLean, '_id' | 'status'>>>()
  if (!campaigns.length) return 0

  type Group = {
    campaignId: string
    isDraft: boolean
    ruleId: string
    ruleName: string
    emails: string[]
    contactIds: string[]
  }
  const groups = new Map<string, Group>()
  for (const contact of contacts) {
    if (!contact.loanStatusKey) continue
    for (const campaign of campaigns) {
      const campaignId = String(campaign._id)
      const rule = findExcludingRule(rules, campaignId, contact.loanStatusKey, contact.ownerEmail)
      if (!rule) continue
      const key = `${campaignId}|${rule.id}`
      const group = groups.get(key) ?? {
        campaignId,
        isDraft: campaign.status === 'Draft',
        ruleId: rule.id,
        ruleName: rule.name,
        emails: [],
        contactIds: []
      }
      if (contact.email) group.emails.push(contact.email)
      if (contact.id && mongoose.isValidObjectId(contact.id)) group.contactIds.push(contact.id)
      groups.set(key, group)
    }
  }

  let removed = 0
  const removedByRule = new Map<string, number>()
  const touchedSending = new Set<string>()
  for (const group of groups.values()) {
    const before = removed
    if (group.isDraft) {
      for (const part of chunk(group.contactIds, CHUNK)) {
        const res = await (ManualRecipient as ManualRecipientModel).deleteMany({
          campaign: group.campaignId,
          contact: { $in: part.map((id) => new mongoose.Types.ObjectId(id)) }
        })
        removed += res.deletedCount ?? 0
      }
      removedByRule.set(group.ruleId, (removedByRule.get(group.ruleId) ?? 0) + (removed - before))
      continue
    }
    for (const part of chunk(group.emails, CHUNK)) {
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
      if (n > 0) touchedSending.add(group.campaignId)
      removed += n
    }
    removedByRule.set(group.ruleId, (removedByRule.get(group.ruleId) ?? 0) + (removed - before))
  }
  for (const [ruleId, count] of removedByRule) {
    if (count > 0) await addRuleCounts(conn, ruleId, { removed: count })
  }

  // A send whose queue just emptied must be closed out even if no worker job is left to do it.
  const models = getTenantClientModels(conn)
  for (const campaignId of touchedSending) {
    const c = campaigns.find((x) => String(x._id) === campaignId)
    if (c?.status === 'Sending') await finalizeCampaignSendIfComplete(models, campaignId)
  }
  if (removed > 0) log('removed', { removed, campaigns: groups.size })
  return removed
}

/**
 * Applies every enabled rule to one contact's CURRENT status: removes them from the campaigns they
 * are now excluded from, and adds them to the recipients of campaigns whose rule they just entered.
 */
export async function applyStatusRulesForContact(
  conn: Connection,
  contactId: string,
  /** Rules already loaded by the caller (a batch loads them once). */
  preloadedRules?: readonly EngineStatusRule[]
): Promise<void> {
  if (!mongoose.isValidObjectId(contactId)) return
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return
  const rules = preloadedRules ?? (await loadEnabledStatusRules(conn))
  if (!rules.length) return

  const { Contact } = getTenantClientModels(conn)
  const contact = await (Contact as ContactModel)
    .findById(contactId)
    .select('email loanStatusKey loanStatusUpdatedAt loanStatusChangedAt isUnsubscribe deletedAt metadata.ownerEmail')
    .lean<ContactLean | null>()
  if (!contact || contact.deletedAt || !contact.loanStatusKey) return

  const slim = slimStatusContact(contact)
  try {
    await removeExcludedContactsFromCampaigns(conn, rules, [slim])
  } catch (err) {
    // Show the problem on the rules that were trying to remove this person, and still go on to
    // enrollment (which already skips anyone an exclude rule covers).
    const message = errorText(err)
    log('remove.failed', { contactId, message })
    for (const rule of rules) {
      if (rule.kind === 'exclude' && loanStatusKeyMatchesStatusRuleTokens(slim.loanStatusKey, rule.statuses)) {
        await recordRuleRun(conn, rule.id, message)
      }
    }
  }

  if (contact.isUnsubscribe === true) return
  for (const rule of matchingEnrollRules(rules, slim.loanStatusKey, slim.ownerEmail)) {
    if (!isContactEligibleForEnrollRule(rule, contact)) continue
    if (findExcludingRule(rules, rule.campaignId!, slim.loanStatusKey, slim.ownerEmail)) continue
    try {
      const res = await enrollContactsIntoCampaign(
        conn,
        rule.campaignId!,
        [{ id: slim.id, email: slim.email }],
        rule.id
      )
      await recordRuleRun(conn, rule.id, res.skipped ?? '')
    } catch (err) {
      const message = errorText(err)
      log('enroll.failed', { ruleId: rule.id, message })
      await recordRuleRun(conn, rule.id, message)
    }
  }
}

/**
 * Fire-and-forget: never lets a rule problem break inbound contact processing. The rules are
 * loaded once for the whole batch and only a few contacts are worked on at a time, so a large
 * sync cannot flood the database with parallel rule runs.
 */
export function scheduleStatusRulesForContacts(conn: Connection, contactIds: readonly string[]): void {
  const ids = [...new Set(contactIds)]
  if (!ids.length) return
  void (async () => {
    if (!(await isStatusCampaignRulesActiveForConnection(conn))) return
    const rules = await loadEnabledStatusRules(conn)
    if (!rules.length) return
    let next = 0
    const worker = async () => {
      while (next < ids.length) {
        const id = ids[next++]!
        try {
          await applyStatusRulesForContact(conn, id, rules)
        } catch (err) {
          log('apply.failed', { contactId: id, err: errorText(err) })
        }
      }
    }
    await Promise.all(Array.from({ length: Math.min(APPLY_CONCURRENCY, ids.length) }, worker))
  })().catch((err) => {
    log('schedule.failed', { err: errorText(err) })
  })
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

export type ReconcileStatusRulesResult = {
  enrolled: number
  removed: number
  /** Number of steps or rules that errored (each one is also saved on its rule as `lastError`). */
  failed: number
}

export type ReconcileStatusRulesOptions = {
  /**
   * Only run these rules (used right after a rule is created or edited, so the owner is not
   * waiting on every other rule). Exclusion is still judged against ALL enabled rules.
   */
  ruleIds?: readonly string[]
}

/**
 * Brings rules in line with the latest synced statuses: catches status changes whose event was
 * missed or arrived in a bulk sync. Safe to run any time and as often as wanted (a person is
 * listed once per campaign; an already-removed person is not removed twice).
 *
 * One failing rule never stops the others: its error is saved on the rule and counted in
 * `failed`, and the remaining rules still run.
 */
export async function reconcileStatusRulesForConnection(
  conn: Connection,
  opts: ReconcileStatusRulesOptions = {}
): Promise<ReconcileStatusRulesResult> {
  const result: ReconcileStatusRulesResult = { enrolled: 0, removed: 0, failed: 0 }
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return result
  const rules = await loadEnabledStatusRules(conn)
  if (!rules.length) return result

  const scope = opts.ruleIds ? new Set(opts.ruleIds) : null
  const inScope = (rule: EngineStatusRule) => !scope || scope.has(rule.id)

  // 1) Removal first, so nobody excluded is enrolled in the same pass.
  const excludeRules = rules.filter((r) => r.kind === 'exclude' && inScope(r))
  const excludeKeys = loanStatusKeysForStatusRuleTokens(
    excludeRules.flatMap((r) => [...r.statuses])
  )
  if (excludeKeys.length) {
    try {
      await forEachContactPage(
        conn,
        { deletedAt: null, loanStatusKey: { $in: excludeKeys } },
        async (contacts) => {
          result.removed += await removeExcludedContactsFromCampaigns(
            conn,
            rules,
            contacts.map(slimStatusContact)
          )
        }
      )
      for (const rule of excludeRules) await recordRuleRun(conn, rule.id, '')
    } catch (err) {
      const message = errorText(err)
      result.failed += 1
      log('reconcile.remove.failed', { message })
      for (const rule of excludeRules) await recordRuleRun(conn, rule.id, message)
    }
  }

  // 2) Enrollment, one rule at a time so a failing rule does not block the others.
  for (const rule of rules.filter((r) => r.kind === 'enroll' && r.campaignId && inScope(r))) {
    if (!rule.includeExisting && !rule.enabledAt) continue
    const keys = loanStatusKeysForStatusRuleTokens(rule.statuses)
    if (!keys.length) continue
    try {
      // Cheap check first: do not page through every contact for a campaign that cannot take them.
      const blocked = await campaignBlockReasonForRule(conn, rule.campaignId!)
      if (blocked) {
        await recordRuleRun(conn, rule.id, blocked)
        continue
      }
      const base: Record<string, unknown> = {
        ...MARKETABLE_CONTACT_BASE,
        loanStatusKey: { $in: keys },
        ...(rule.includeExisting ? {} : { loanStatusChangedAt: { $gte: rule.enabledAt } })
      }
      const query = mergeContactOwnerScopeFilter(base, [...(rule.contactOwnerEmails ?? [])])
      let lastError = ''
      await forEachContactPage(conn, query, async (contacts) => {
        const targets = contacts
          .filter(
            (c) =>
              !findExcludingRule(rules, rule.campaignId!, c.loanStatusKey, slimStatusContact(c).ownerEmail)
          )
          .map((c) => ({ id: String(c._id), email: normalizeMarketingEmail(c.email) }))
        if (!targets.length) return
        const res = await enrollContactsIntoCampaign(conn, rule.campaignId!, targets, rule.id)
        result.enrolled += res.added
        if (res.skipped) lastError = res.skipped
      })
      await recordRuleRun(conn, rule.id, lastError)
    } catch (err) {
      const message = errorText(err)
      result.failed += 1
      log('reconcile.enroll.failed', { ruleId: rule.id, message })
      await recordRuleRun(conn, rule.id, message)
    }
  }

  if (result.enrolled || result.removed || result.failed) log('reconcile', { ...result })
  return result
}
