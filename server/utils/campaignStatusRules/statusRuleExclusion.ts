import type { Connection } from 'mongoose'
import { normalizeMarketingEmail } from '@server/helpers/marketingEmail'
import { getTenantClientModels } from '@server/models/tenant/tenantClientModels'
import type { ContactLean, ContactModel } from '@server/types/tenant/contact.model'
import { isStatusCampaignRulesActiveForConnection } from './statusCampaignRulesFeature'
import { loadEnabledStatusRules } from './statusRuleLoader'
import { findExcludingRule } from '~~/shared/campaignStatusRules'

const EMAIL_CHUNK = 1000

export type StatusContactSlim = {
  email: string
  loanStatusKey?: string
  loanStatusUpdatedAt?: Date | null
  ownerEmail: string
}

export function slimStatusContact(
  c: Pick<ContactLean, 'email' | 'loanStatusKey' | 'loanStatusUpdatedAt' | 'metadata'>
): StatusContactSlim {
  const owner = (c.metadata as { ownerEmail?: unknown } | undefined)?.ownerEmail
  return {
    email: normalizeMarketingEmail(c.email),
    loanStatusKey: c.loanStatusKey,
    loanStatusUpdatedAt: c.loanStatusUpdatedAt ?? null,
    ownerEmail: typeof owner === 'string' ? owner.trim().toLowerCase() : ''
  }
}

/**
 * Emails (normalized) that an active exclude rule keeps out of this campaign right now, mapped to
 * the rule name. Uses each contact's CURRENT LendingQB status, so a late status change still
 * blocks a Scheduled or already-queued send. Returns an empty map when the feature is off for the
 * tenant, so tenants without it are never affected.
 */
export async function findStatusExcludedEmails(
  conn: Connection,
  campaignId: string,
  emails: readonly string[]
): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!emails.length) return out
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return out
  const rules = await loadEnabledStatusRules(conn)
  if (!rules.some((r) => r.kind === 'exclude')) return out

  const normalized = [...new Set(emails.map((e) => normalizeMarketingEmail(e)).filter(Boolean))]
  const { Contact } = getTenantClientModels(conn)

  for (let i = 0; i < normalized.length; i += EMAIL_CHUNK) {
    const chunk = normalized.slice(i, i + EMAIL_CHUNK)
    const docs = await (Contact as ContactModel)
      .find({ email: { $in: chunk }, deletedAt: null, loanStatusKey: { $type: 'string', $ne: '' } })
      .select('email loanStatusKey loanStatusUpdatedAt metadata.ownerEmail')
      .lean<ContactLean[]>()

    // Same email on several contacts: the newest status wins.
    const newest = new Map<string, StatusContactSlim>()
    for (const doc of docs) {
      const slim = slimStatusContact(doc)
      const prev = newest.get(slim.email)
      const t = slim.loanStatusUpdatedAt ? new Date(slim.loanStatusUpdatedAt).getTime() : 0
      const pt = prev?.loanStatusUpdatedAt ? new Date(prev.loanStatusUpdatedAt).getTime() : 0
      if (!prev || t >= pt) newest.set(slim.email, slim)
    }

    for (const slim of newest.values()) {
      const rule = findExcludingRule(rules, campaignId, slim.loanStatusKey, slim.ownerEmail)
      if (rule) out.set(slim.email, rule.name)
    }
  }
  return out
}

/** True when an enabled enroll rule feeds this campaign (so it must not be sent/rebuilt by hand). */
export async function isCampaignFedByStatusEnrollRule(
  conn: Connection,
  campaignId: string
): Promise<boolean> {
  if (!(await isStatusCampaignRulesActiveForConnection(conn))) return false
  const rules = await loadEnabledStatusRules(conn)
  return rules.some((r) => r.kind === 'enroll' && String(r.campaignId) === String(campaignId))
}
