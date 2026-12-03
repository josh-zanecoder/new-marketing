import { describe, expect, it } from 'vitest'
import {
  findExcludingRule,
  findStatusRuleConflict,
  statusTokensFullyCovered,
  isContactEligibleForEnrollRule,
  loanStatusKeyMatchesStatusRuleTokens,
  loanStatusKeysForStatusRuleTokens,
  matchingEnrollRules,
  normalizeStatusRuleTokens,
  parseStatusRuleInput,
  parseStatusRuleToken,
  statusRuleCampaignBlockReason,
  type StatusRuleLite
} from './campaignStatusRules'

const ID_A = 'a'.repeat(24)
const ID_B = 'b'.repeat(24)

const enrollNewLead: StatusRuleLite = {
  id: 'r1',
  kind: 'enroll',
  enabled: true,
  statuses: ['category:new_active_leads'],
  campaignId: ID_A
}
const excludeProcessingAll: StatusRuleLite = {
  id: 'r2',
  kind: 'exclude',
  enabled: true,
  statuses: ['category:active_borrowers'],
  campaignScope: 'all'
}

describe('status tokens', () => {
  it('parses categories and exact statuses, drops junk', () => {
    expect(parseStatusRuleToken('category:new_active_leads')).toEqual({ type: 'category', key: 'new_active_leads' })
    expect(parseStatusRuleToken('status:LQB Processing')).toEqual({ type: 'status', key: 'processing' })
    expect(parseStatusRuleToken('category:nope')).toBeNull()
    expect(parseStatusRuleToken('hello')).toBeNull()
    expect(normalizeStatusRuleTokens(['category:on_hold', 'category:on_hold', 'x', 'status:funded'])).toEqual([
      'category:on_hold',
      'status:funded'
    ])
  })

  it('matches the LendingQB status keys (New Lead / LQB Processing from the requirements)', () => {
    expect(loanStatusKeyMatchesStatusRuleTokens('lead new', ['category:new_active_leads'])).toBe(true)
    expect(loanStatusKeyMatchesStatusRuleTokens('new lead', ['category:new_active_leads'])).toBe(true)
    expect(loanStatusKeyMatchesStatusRuleTokens('processing', ['category:active_borrowers'])).toBe(true)
    expect(loanStatusKeyMatchesStatusRuleTokens('processing', ['category:new_active_leads'])).toBe(false)
    expect(loanStatusKeyMatchesStatusRuleTokens('processing', ['status:processing'])).toBe(true)
    expect(loanStatusKeyMatchesStatusRuleTokens('', ['status:processing'])).toBe(false)
    expect(loanStatusKeyMatchesStatusRuleTokens('legacy record', ['category:past_clients'])).toBe(false)
  })

  it('expands tokens to keys for Mongo queries', () => {
    const keys = loanStatusKeysForStatusRuleTokens(['category:past_clients', 'status:custom thing'])
    expect(keys).toContain('funded')
    expect(keys).toContain('custom thing')
  })
})

describe('enrollment eligibility (only entering a status counts)', () => {
  const enabledAt = new Date('2026-11-10T00:00:00.000Z')
  it('enrolls only when the status changed after the rule was turned on', () => {
    expect(isContactEligibleForEnrollRule({ enabledAt }, { loanStatusChangedAt: new Date('2026-11-11T00:00:00.000Z') })).toBe(true)
    expect(isContactEligibleForEnrollRule({ enabledAt }, { loanStatusChangedAt: new Date('2026-11-01T00:00:00.000Z') })).toBe(false)
    expect(isContactEligibleForEnrollRule({ enabledAt }, {})).toBe(false)
    expect(isContactEligibleForEnrollRule({ enabledAt: null }, { loanStatusChangedAt: new Date() })).toBe(false)
  })
  it('includeExisting covers people already in the status', () => {
    expect(isContactEligibleForEnrollRule({ includeExisting: true, enabledAt: null }, {})).toBe(true)
  })
})

describe('enroll rules', () => {
  it('returns the enabled enroll rules whose statuses cover the contact', () => {
    expect(matchingEnrollRules([enrollNewLead, excludeProcessingAll], 'lead new')).toEqual([enrollNewLead])
    expect(matchingEnrollRules([enrollNewLead], 'processing')).toEqual([])
    expect(matchingEnrollRules([{ ...enrollNewLead, enabled: false }], 'lead new')).toEqual([])
  })
  it('respects the rule owner scope', () => {
    const scoped = { ...enrollNewLead, contactOwnerEmails: ['lo@x.com'] }
    expect(matchingEnrollRules([scoped], 'lead new', 'LO@x.com')).toHaveLength(1)
    expect(matchingEnrollRules([scoped], 'lead new', 'other@x.com')).toHaveLength(0)
    expect(matchingEnrollRules([scoped], 'lead new', undefined)).toHaveLength(0)
  })
})

describe('exclude rules', () => {
  it('removes a processing borrower from general promotions (scope: all)', () => {
    expect(findExcludingRule([excludeProcessingAll], ID_B, 'processing')?.id).toBe('r2')
  })
  it('does not touch a borrower who is not in an excluded status', () => {
    expect(findExcludingRule([excludeProcessingAll], ID_B, 'lead new')).toBeNull()
    expect(findExcludingRule([excludeProcessingAll], ID_B, undefined)).toBeNull()
  })
  it('selected scope only protects the listed campaigns', () => {
    const rule: StatusRuleLite = { ...excludeProcessingAll, campaignScope: 'selected', campaignIds: [ID_A] }
    expect(findExcludingRule([rule], ID_A, 'processing')?.id).toBe('r2')
    expect(findExcludingRule([rule], ID_B, 'processing')).toBeNull()
  })
  it('a disabled rule does nothing', () => {
    expect(findExcludingRule([{ ...excludeProcessingAll, enabled: false }], ID_B, 'processing')).toBeNull()
  })
  it('scope "all" never blocks a campaign an enroll rule deliberately feeds for that status', () => {
    const processingUpdates: StatusRuleLite = {
      id: 'r3',
      kind: 'enroll',
      enabled: true,
      statuses: ['category:active_borrowers'],
      campaignId: ID_B
    }
    expect(findExcludingRule([excludeProcessingAll, processingUpdates], ID_B, 'processing')).toBeNull()
    // ...but general promotions are still blocked.
    expect(findExcludingRule([excludeProcessingAll, processingUpdates], ID_A, 'processing')?.id).toBe('r2')
  })
  it('a specific status exclude rule overrides a broad category enroll rule even with scope "all"', () => {
    const enrollActiveBorrowers: StatusRuleLite = {
      id: 'r-active',
      kind: 'enroll',
      enabled: true,
      statuses: ['category:active_borrowers'],
      campaignId: ID_B
    }
    const excludeInUnderwriting: StatusRuleLite = {
      id: 'r-uw',
      kind: 'exclude',
      enabled: true,
      statuses: ['status:in underwriting'],
      campaignScope: 'all'
    }
    // LQB In Underwriting is inside Active Borrowers, but the specific exclude wins:
    expect(findExcludingRule([enrollActiveBorrowers, excludeInUnderwriting], ID_B, 'in underwriting')?.id).toBe('r-uw')
    // Other Active Borrowers statuses (like Loan Open) are still left alone:
    expect(findExcludingRule([enrollActiveBorrowers, excludeInUnderwriting], ID_B, 'loan open')).toBeNull()
  })
  it('scope "all" still does not self-block when both enroll and exclude target the same exact status', () => {
    const enrollUw: StatusRuleLite = {
      id: 'r-uw-enroll',
      kind: 'enroll',
      enabled: true,
      statuses: ['status:in underwriting'],
      campaignId: ID_B
    }
    const excludeUw: StatusRuleLite = {
      id: 'r-uw-exclude',
      kind: 'exclude',
      enabled: true,
      statuses: ['status:in underwriting'],
      campaignScope: 'all'
    }
    expect(findExcludingRule([enrollUw, excludeUw], ID_B, 'in underwriting')).toBeNull()
    expect(findExcludingRule([enrollUw, excludeUw], ID_A, 'in underwriting')?.id).toBe('r-uw-exclude')
  })
  it('an explicitly selected campaign is blocked even if an enroll rule feeds it', () => {
    const selected: StatusRuleLite = { ...excludeProcessingAll, campaignScope: 'selected', campaignIds: [ID_B] }
    const feed: StatusRuleLite = { ...enrollNewLead, statuses: ['category:active_borrowers'], campaignId: ID_B }
    expect(findExcludingRule([selected, feed], ID_B, 'processing')?.id).toBe('r2')
  })
  it('a New Lead nurture campaign is left alone for New Lead but cleared once Processing starts', () => {
    const rules = [enrollNewLead, excludeProcessingAll]
    expect(findExcludingRule(rules, ID_A, 'lead new')).toBeNull()
    expect(findExcludingRule(rules, ID_A, 'processing')?.id).toBe('r2')
  })
  it('respects the rule owner scope', () => {
    const scoped = { ...excludeProcessingAll, contactOwnerEmails: ['lo@x.com'] }
    expect(findExcludingRule([scoped], ID_B, 'processing', 'lo@x.com')?.id).toBe('r2')
    expect(findExcludingRule([scoped], ID_B, 'processing', 'other@x.com')).toBeNull()
  })
})

describe('parseStatusRuleInput', () => {
  const base = { name: 'Nurture', kind: 'enroll', statuses: ['category:new_active_leads'], campaignId: ID_A }
  it('accepts a valid enroll rule', () => {
    const r = parseStatusRuleInput({ ...base, enabled: true })
    expect(r).toMatchObject({ ok: true, value: { kind: 'enroll', enabled: true, campaignId: ID_A, includeExisting: false } })
  })
  it('requires a name, a valid kind, statuses and a campaign', () => {
    expect(parseStatusRuleInput({ ...base, name: ' ' })).toMatchObject({ ok: false })
    expect(parseStatusRuleInput({ ...base, kind: 'x' })).toMatchObject({ ok: false })
    expect(parseStatusRuleInput({ ...base, statuses: ['nope'] })).toMatchObject({ ok: false })
    expect(parseStatusRuleInput({ ...base, campaignId: 'bad' })).toMatchObject({ ok: false })
  })
  it('exclude rule: scope all by default, selected needs campaigns', () => {
    const ok = parseStatusRuleInput({ name: 'Hold', kind: 'exclude', statuses: ['category:on_hold'] })
    expect(ok).toMatchObject({ ok: true, value: { campaignScope: 'all', campaignIds: [], campaignId: '' } })
    expect(
      parseStatusRuleInput({ name: 'Hold', kind: 'exclude', statuses: ['category:on_hold'], campaignScope: 'selected' })
    ).toMatchObject({ ok: false })
    expect(
      parseStatusRuleInput({
        name: 'Hold',
        kind: 'exclude',
        statuses: ['category:on_hold'],
        campaignScope: 'selected',
        campaignIds: [ID_A, 'bad']
      })
    ).toMatchObject({ ok: true, value: { campaignIds: [ID_A] } })
  })
  it('rules are off unless explicitly enabled', () => {
    expect(parseStatusRuleInput(base)).toMatchObject({ ok: true, value: { enabled: false } })
  })
})

describe('statusRuleCampaignBlockReason (which campaigns a rule may add people to)', () => {
  it('allows a Draft campaign with hand-picked recipients', () => {
    expect(statusRuleCampaignBlockReason({ status: 'Draft', recipientsType: 'manual' })).toBeNull()
  })

  it.each(['Sending', 'Paused', 'Stopped', 'Sent', 'Failed'])('blocks a %s campaign', (status) => {
    expect(statusRuleCampaignBlockReason({ status })).toMatch(/Draft/)
  })

  it('blocks a Scheduled campaign with its own message', () => {
    expect(statusRuleCampaignBlockReason({ status: 'Scheduled' })).toMatch(/scheduled/)
  })

  it('blocks a campaign that sends to a recipient list', () => {
    expect(
      statusRuleCampaignBlockReason({ status: 'Draft', recipientsType: 'list', recipientsListId: 'l1' })
    ).toMatch(/recipient list/)
  })
})

describe('findStatusRuleConflict (rules that could never work together)', () => {
  const ACTIVE = 'category:active_borrowers'
  const enroll = (over: Partial<StatusRuleLite> & { name?: string } = {}) => ({
    id: 'enroll1',
    name: 'Active to Campaign 1',
    kind: 'enroll' as const,
    enabled: true,
    statuses: [ACTIVE],
    campaignId: ID_A,
    ...over
  })
  const exclude = (over: Partial<StatusRuleLite> & { name?: string } = {}) => ({
    id: 'exclude1',
    name: 'Stop active borrowers',
    kind: 'exclude' as const,
    enabled: true,
    statuses: [ACTIVE],
    campaignScope: 'selected' as const,
    campaignIds: [ID_A],
    ...over
  })

  it('refuses an enroll rule whose campaign a "selected campaigns" remove rule fully covers', () => {
    const hit = findStatusRuleConflict(enroll({ id: 'new' }), [exclude()])
    expect(hit?.ruleName).toBe('Stop active borrowers')
    expect(hit?.message).toMatch(/never add anyone/)
  })

  it('refuses the same contradiction from the remove-rule side', () => {
    const hit = findStatusRuleConflict(exclude({ id: 'new' }), [enroll()])
    expect(hit?.ruleName).toBe('Active to Campaign 1')
    expect(hit?.message).toMatch(/from adding anyone/)
  })

  it('treats a specific status inside the covered group as covered', () => {
    expect(
      findStatusRuleConflict(enroll({ id: 'new', statuses: ['status:in underwriting'] }), [exclude()])
    ).not.toBeNull()
  })

  it('refuses an "All campaigns" remove rule for the same status as an enroll rule, both ways', () => {
    const all = { campaignScope: 'all' as const, campaignIds: [] }
    expect(findStatusRuleConflict(enroll({ id: 'new' }), [exclude(all)])?.message).toMatch(/every campaign/)
    expect(findStatusRuleConflict(exclude({ id: 'new', ...all }), [enroll()])?.message).toMatch(/Only the ones I choose/)
  })

  it('allows an "All campaigns" remove rule for other statuses than the enroll rule', () => {
    const all = { campaignScope: 'all' as const, campaignIds: [] }
    expect(
      findStatusRuleConflict(exclude({ id: 'new', ...all, statuses: ['category:new_active_leads'] }), [enroll()])
    ).toBeNull()
  })

  it('flags both rules of an existing contradicting pair', () => {
    const a = enroll()
    const x = exclude({ campaignScope: 'all', campaignIds: [] })
    expect(findStatusRuleConflict(a, [a, x])).not.toBeNull()
    expect(findStatusRuleConflict(x, [a, x])).not.toBeNull()
  })

  it('allows a remove rule that only carves one specific status out of a group-wide enroll rule', () => {
    expect(
      findStatusRuleConflict(exclude({ id: 'new', statuses: ['status:in underwriting'] }), [enroll()])
    ).toBeNull()
  })

  it('allows a remove rule that lists other campaigns, or other statuses', () => {
    expect(findStatusRuleConflict(exclude({ id: 'new', campaignIds: [ID_B] }), [enroll()])).toBeNull()
    expect(
      findStatusRuleConflict(exclude({ id: 'new', statuses: ['category:new_active_leads'] }), [enroll()])
    ).toBeNull()
  })

  it('ignores paused rules, and a paused candidate', () => {
    expect(findStatusRuleConflict(enroll({ id: 'new' }), [exclude({ enabled: false })])).toBeNull()
    expect(findStatusRuleConflict(enroll({ id: 'new', enabled: false }), [exclude()])).toBeNull()
  })

  it('does not compare a rule with itself when it is edited', () => {
    expect(findStatusRuleConflict(exclude(), [exclude()])).toBeNull()
  })

  it('only conflicts when the two rules look at the same loan officers', () => {
    const mine = ['lo1@example.com']
    const theirs = ['lo2@example.com']
    expect(
      findStatusRuleConflict(enroll({ id: 'new', contactOwnerEmails: mine }), [exclude({ contactOwnerEmails: theirs })])
    ).toBeNull()
    expect(
      findStatusRuleConflict(enroll({ id: 'new', contactOwnerEmails: mine }), [exclude({ contactOwnerEmails: [] })])
    ).not.toBeNull()
  })
})

describe('statusTokensFullyCovered', () => {
  it('a group covers its statuses, a status never covers a group', () => {
    expect(statusTokensFullyCovered(['status:in underwriting'], ['category:active_borrowers'])).toBe(true)
    expect(statusTokensFullyCovered(['category:active_borrowers'], ['status:in underwriting'])).toBe(false)
    expect(statusTokensFullyCovered([], ['category:active_borrowers'])).toBe(false)
  })
})
