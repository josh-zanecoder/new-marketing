/**
 * Status-based campaign rules (LendingQB loan status).
 *
 * Two kinds of rule, both driven by the contact's synced LendingQB status (`loanStatusKey`):
 * - `enroll`: when a contact ENTERS one of the statuses, add them to a campaign automatically.
 * - `exclude`: while a contact is IN one of the statuses, keep them out of campaigns
 *   (queued sends are removed, and the send step skips them).
 *
 * A status is picked as a token so the rules stay dynamic:
 * - `category:<key>` – one of the predefined marketing categories (a status added to a category
 *   later is covered without editing the rule);
 * - `status:<normalized key>` – one exact LendingQB status (e.g. `status:processing`).
 */
import {
  MARKETING_STATUS_CATEGORY_PREFIX,
  marketingStatusCategoryKeyFromToken
} from './marketingStatusCategories'
import { lendingQbCategoryOfKey, lendingQbStatusKeysForCategory, normalizeLendingQbStatus, canonicalLendingQbStatusKey, lendingQbStatusKeysForCanonical } from './lendingQbStatusCategories'

export const STATUS_RULE_STATUS_PREFIX = 'status:'

export const STATUS_RULE_KINDS = ['enroll', 'exclude'] as const
export type StatusRuleKind = (typeof STATUS_RULE_KINDS)[number]

export const STATUS_RULE_CAMPAIGN_SCOPES = ['all', 'selected'] as const
export type StatusRuleCampaignScope = (typeof STATUS_RULE_CAMPAIGN_SCOPES)[number]

export const STATUS_RULE_MAX_STATUSES = 50
export const STATUS_RULE_MAX_CAMPAIGNS = 100
export const STATUS_RULE_NAME_MAX = 120
/** Campaign statuses whose queued recipients can still be removed by an exclude rule. */
export const STATUS_RULE_ACTIVE_SEND_STATUSES = ['Sending', 'Paused', 'Stopped'] as const
/**
 * Campaign statuses an enroll rule may add people to. A rule only fills the campaign's recipient
 * list; it never sends. So the campaign has to still be a draft that the owner sends by hand.
 */
export const STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES = ['Draft'] as const

/**
 * Why a campaign cannot receive people from an enroll rule, or `null` when it can.
 * Shared by the server (rule save and enrollment) so both give the same plain-language reason.
 */
export function statusRuleCampaignBlockReason(campaign: {
  status?: string | null
  recipientsType?: string | null
  recipientsListId?: string | null
  liveListAudience?: boolean | null
}): string | null {
  const status = String(campaign.status ?? '')
  if (status === 'Scheduled') {
    return 'This campaign is scheduled. Unschedule it before using it in a rule.'
  }
  if (!(STATUS_RULE_ENROLLABLE_CAMPAIGN_STATUSES as readonly string[]).includes(status)) {
    return `This campaign is ${status || 'not a draft'}. Rules only add people to a Draft campaign that you send yourself. Duplicate it into a new draft to use it again.`
  }
  // People added by a rule become the campaign's own recipient list, which takes priority over a
  // chosen recipient list, so a campaign built on a list is not a valid target.
  if (campaign.recipientsType === 'list' && String(campaign.recipientsListId ?? '').trim() !== '') {
    return 'This campaign sends to a recipient list, so people cannot be added to it automatically. Use a campaign with hand-picked recipients.'
  }
  return null
}

export type StatusRuleLite = {
  id: string
  kind: StatusRuleKind
  enabled: boolean
  statuses: readonly string[]
  /** Enroll: the campaign contacts are added to. */
  campaignId?: string
  /** Exclude: which campaigns are protected. */
  campaignScope?: StatusRuleCampaignScope
  campaignIds?: readonly string[]
  /** Limit to contacts owned by these emails; empty = every contact. */
  contactOwnerEmails?: readonly string[]
}

export type ParsedStatusToken =
  | { type: 'category'; key: string }
  | { type: 'status'; key: string }

export function statusRuleCategoryToken(categoryKey: string): string {
  return `${MARKETING_STATUS_CATEGORY_PREFIX}${categoryKey}`
}

export function statusRuleStatusToken(rawStatus: string): string {
  const key = normalizeLendingQbStatus(rawStatus)
  return key ? `${STATUS_RULE_STATUS_PREFIX}${key}` : ''
}

export function parseStatusRuleToken(token: unknown): ParsedStatusToken | null {
  const t = typeof token === 'string' ? token.trim().toLowerCase() : ''
  if (!t) return null
  const category = marketingStatusCategoryKeyFromToken(t)
  if (category) return { type: 'category', key: category }
  if (t.startsWith(STATUS_RULE_STATUS_PREFIX)) {
    const key = normalizeLendingQbStatus(t.slice(STATUS_RULE_STATUS_PREFIX.length))
    if (key && key.length <= 100) return { type: 'status', key }
  }
  return null
}

/** Valid, de-duplicated tokens (anything unrecognised is dropped). */
export function normalizeStatusRuleTokens(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out = new Set<string>()
  for (const item of raw) {
    const parsed = parseStatusRuleToken(item)
    if (!parsed) continue
    out.add(parsed.type === 'category' ? statusRuleCategoryToken(parsed.key) : `${STATUS_RULE_STATUS_PREFIX}${parsed.key}`)
    if (out.size >= STATUS_RULE_MAX_STATUSES) break
  }
  return [...out]
}

/** Every normalized `loanStatusKey` covered by the tokens; for Mongo `$in` queries. */
export function loanStatusKeysForStatusRuleTokens(tokens: readonly string[]): string[] {
  const keys = new Set<string>()
  for (const token of tokens) {
    const parsed = parseStatusRuleToken(token)
    if (!parsed) continue
    if (parsed.type === 'status') {
      for (const key of lendingQbStatusKeysForCanonical(canonicalLendingQbStatusKey(parsed.key))) keys.add(key)
      continue
    }
    for (const key of lendingQbStatusKeysForCategory(parsed.key as never)) keys.add(key)
  }
  return [...keys]
}

/** True when a contact's LendingQB status key is covered by any of the tokens. */
export function loanStatusKeyMatchesStatusRuleTokens(
  loanStatusKey: unknown,
  tokens: readonly string[]
): boolean {
  const key = typeof loanStatusKey === 'string' ? loanStatusKey.trim() : ''
  if (!key) return false
  for (const token of tokens) {
    const parsed = parseStatusRuleToken(token)
    if (!parsed) continue
    if (parsed.type === 'status') {
      if (canonicalLendingQbStatusKey(parsed.key) === canonicalLendingQbStatusKey(key)) return true
    } else if (lendingQbCategoryOfKey(key) === parsed.key) {
      return true
    }
  }
  return false
}

function inOwnerScope(rule: StatusRuleLite, contactOwnerEmail: string | undefined): boolean {
  const scope = (rule.contactOwnerEmails ?? []).map((e) => e.trim().toLowerCase()).filter(Boolean)
  if (!scope.length) return true
  const owner = String(contactOwnerEmail ?? '').trim().toLowerCase()
  return owner !== '' && scope.includes(owner)
}

/** Enabled enroll rules whose statuses cover the contact's current status (and owner scope). */
export function matchingEnrollRules<T extends StatusRuleLite>(
  rules: readonly T[],
  loanStatusKey: unknown,
  contactOwnerEmail?: string
): T[] {
  return rules.filter(
    (r) =>
      r.enabled &&
      r.kind === 'enroll' &&
      !!r.campaignId &&
      inOwnerScope(r, contactOwnerEmail) &&
      loanStatusKeyMatchesStatusRuleTokens(loanStatusKey, r.statuses)
  )
}

/** True when a contact's LendingQB status key matches an exact `status:` token (not just a broad category). */
export function loanStatusKeyMatchesExactStatusToken(
  loanStatusKey: unknown,
  tokens: readonly string[]
): boolean {
  const key = typeof loanStatusKey === 'string' ? loanStatusKey.trim() : ''
  if (!key) return false
  const canonical = canonicalLendingQbStatusKey(key)
  for (const token of tokens) {
    const parsed = parseStatusRuleToken(token)
    if (parsed?.type === 'status' && canonicalLendingQbStatusKey(parsed.key) === canonical) {
      return true
    }
  }
  return false
}

/**
 * The exclude rule (if any) that keeps this contact out of `campaignId` right now.
 * - `selected` scope: the campaign must be listed (always overrides enroll rules).
 * - `all` scope: every campaign, EXCEPT one an enabled enroll rule deliberately feeds for the
 *   contact's current status (so "New Lead" can enter a nurture campaign while "Processing"
 *   leaves general promotions, and a "Processing updates" enroll rule is never self-blocked).
 *   However, a more specific exclude rule (an exact status like `LQB In Underwriting`) still
 *   overrides a broad category enroll rule (like `Active Borrowers`), so you can carve out
 *   specific statuses from a category campaign.
 */
export function findExcludingRule<T extends StatusRuleLite>(
  rules: readonly T[],
  campaignId: string,
  loanStatusKey: unknown,
  contactOwnerEmail?: string
): T | null {
  if (!loanStatusKey) return null
  const id = String(campaignId)
  const matchingEnrollsForCampaign = matchingEnrollRules(
    rules,
    loanStatusKey,
    contactOwnerEmail
  ).filter((r) => String(r.campaignId) === id)
  const fedByEnroll = matchingEnrollsForCampaign.length > 0
  const fedByExactEnroll = matchingEnrollsForCampaign.some((r) =>
    loanStatusKeyMatchesExactStatusToken(loanStatusKey, r.statuses)
  )
  for (const rule of rules) {
    if (!rule.enabled || rule.kind !== 'exclude') continue
    if (!inOwnerScope(rule, contactOwnerEmail)) continue
    if (!loanStatusKeyMatchesStatusRuleTokens(loanStatusKey, rule.statuses)) continue
    const scope = rule.campaignScope === 'selected' ? 'selected' : 'all'
    if (scope === 'selected') {
      if ((rule.campaignIds ?? []).map(String).includes(id)) return rule
      continue
    }
    if (!fedByEnroll) return rule
    if (!fedByExactEnroll && loanStatusKeyMatchesExactStatusToken(loanStatusKey, rule.statuses)) {
      return rule
    }
  }
  return null
}

/**
 * Whether a contact counts as having ENTERED an enroll rule's status: it changed to that status
 * after the rule was turned on (or the rule explicitly includes people already in the status).
 */
export function isContactEligibleForEnrollRule(
  rule: { includeExisting?: boolean; enabledAt?: Date | string | null },
  contact: { loanStatusChangedAt?: Date | string | null }
): boolean {
  if (rule.includeExisting) return true
  if (!rule.enabledAt || !contact.loanStatusChangedAt) return false
  return new Date(contact.loanStatusChangedAt).getTime() >= new Date(rule.enabledAt).getTime()
}

export type StatusRuleInput = {
  name: string
  kind: StatusRuleKind
  statuses: string[]
  enabled: boolean
  campaignId: string
  campaignScope: StatusRuleCampaignScope
  campaignIds: string[]
  includeExisting: boolean
}

export type StatusRuleInputResult =
  | { ok: true; value: StatusRuleInput }
  | { ok: false; message: string }

const OBJECT_ID = /^[a-f0-9]{24}$/i

/** Validates a create/update body. Pure so the API and tests share the same rules. */
export function parseStatusRuleInput(body: unknown): StatusRuleInputResult {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const name = typeof b.name === 'string' ? b.name.trim() : ''
  if (!name) return { ok: false, message: 'Rule name is required' }
  if (name.length > STATUS_RULE_NAME_MAX) {
    return { ok: false, message: `Rule name must be ${STATUS_RULE_NAME_MAX} characters or fewer` }
  }
  const kind = b.kind
  if (kind !== 'enroll' && kind !== 'exclude') {
    return { ok: false, message: 'Rule type must be enroll or exclude' }
  }
  const statuses = normalizeStatusRuleTokens(b.statuses)
  if (!statuses.length) return { ok: false, message: 'Pick at least one status' }

  const campaignId = typeof b.campaignId === 'string' ? b.campaignId.trim() : ''
  const rawIds = Array.isArray(b.campaignIds) ? b.campaignIds : []
  const campaignIds = [
    ...new Set(
      rawIds
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .filter((v) => OBJECT_ID.test(v))
    )
  ].slice(0, STATUS_RULE_MAX_CAMPAIGNS)
  const campaignScope: StatusRuleCampaignScope = b.campaignScope === 'selected' ? 'selected' : 'all'

  if (kind === 'enroll' && !OBJECT_ID.test(campaignId)) {
    return { ok: false, message: 'Pick the campaign contacts should be added to' }
  }
  if (kind === 'exclude' && campaignScope === 'selected' && !campaignIds.length) {
    return { ok: false, message: 'Pick at least one campaign to exclude contacts from' }
  }

  return {
    ok: true,
    value: {
      name,
      kind,
      statuses,
      enabled: b.enabled === true,
      campaignId: kind === 'enroll' ? campaignId : '',
      campaignScope: kind === 'exclude' ? campaignScope : 'all',
      campaignIds: kind === 'exclude' && campaignScope === 'selected' ? campaignIds : [],
      includeExisting: kind === 'enroll' && b.includeExisting === true
    }
  }
}
