import type { Connection } from 'mongoose'
import mongoose from 'mongoose'
import { isValidMarketingEmail, normalizeMarketingEmail } from '@server/helpers/marketingEmail'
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

/** A contact to add to a campaign. */
export type EnrollTarget = { id: string; email: string }
export type EnrollResult = { added: number; skipped?: string }

/**
 * Adds people to a Draft campaign's recipient list. Already-listed people are left alone (the
 * list is unique per campaign and contact), so this is safe to repeat. A campaign that is not a
 * Draft, is scheduled, or uses a live filtered list is skipped with a plain-language reason.
 */
export async function enrollContactsIntoCampaign(
  conn: Connection,
  campaignId: string,
  targets: readonly EnrollTarget[]
): Promise<EnrollResult> {
  // Never change a campaign unless the tenant's Status Automation permission is on.
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return { added: 0 }
  const { Campaign, ManualRecipient } = getTenantClientModels(conn)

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
    const missing = ids.filter((id) => !listed.has(String(id)))
    if (!missing.length) continue
    try {
      const res = await (ManualRecipient as ManualRecipientModel).insertMany(
        missing.map((contact) => ({ campaign: campaignId, contact, clientId: '' })) as unknown as
          ManualRecipientInsertManyCast[],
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
  if (added > 0) log('enrolled', { campaignId, added })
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
  const touchedSending = new Set<string>()
  for (const group of groups.values()) {
    if (group.isDraft) {
      for (const part of chunk(group.contactIds, CHUNK)) {
        const res = await (ManualRecipient as ManualRecipientModel).deleteMany({
          campaign: group.campaignId,
          contact: { $in: part.map((id) => new mongoose.Types.ObjectId(id)) }
        })
        removed += res.deletedCount ?? 0
      }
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
  await removeExcludedContactsFromCampaigns(conn, rules, [slim])

  if (contact.isUnsubscribe === true) return
  for (const rule of matchingEnrollRules(rules, slim.loanStatusKey, slim.ownerEmail)) {
    if (!isContactEligibleForEnrollRule(rule, contact)) continue
    if (findExcludingRule(rules, rule.campaignId!, slim.loanStatusKey, slim.ownerEmail)) continue
    try {
      const res = await enrollContactsIntoCampaign(conn, rule.campaignId!, [
        { id: slim.id, email: slim.email }
      ])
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

export type ReconcileStatusRulesResult = { enrolled: number; removed: number }

/**
 * Brings every rule in line with the latest synced statuses: catches status changes whose event
 * was missed or arrived in a bulk sync. Safe to run any time and as often as wanted (a person is
 * listed once per campaign; an already-removed person is not removed twice).
 */
export async function reconcileStatusRulesForConnection(
  conn: Connection
): Promise<ReconcileStatusRulesResult> {
  const result: ReconcileStatusRulesResult = { enrolled: 0, removed: 0 }
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return result
  const rules = await loadEnabledStatusRules(conn)
  if (!rules.length) return result

  // 1) Removal first, so nobody excluded is enrolled in the same pass.
  const excludeRules = rules.filter((r) => r.kind === 'exclude')
  const excludeKeys = loanStatusKeysForStatusRuleTokens(
    excludeRules.flatMap((r) => [...r.statuses])
  )
  if (excludeKeys.length) {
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
    for (const rule of excludeRules) {
      await recordRuleRun(conn, rule.id, '')
    }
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
      const targets = contacts
        .filter(
          (c) => !findExcludingRule(rules, rule.campaignId!, c.loanStatusKey, slimStatusContact(c).ownerEmail)
        )
        .map((c) => ({ id: String(c._id), email: normalizeMarketingEmail(c.email) }))
      if (!targets.length) return
      const res = await enrollContactsIntoCampaign(conn, rule.campaignId!, targets)
      result.enrolled += res.added
      if (res.skipped) lastError = res.skipped
    })
    await recordRuleRun(conn, rule.id, lastError)
  }

  if (result.enrolled || result.removed) log('reconcile', { ...result })
  return result
}
