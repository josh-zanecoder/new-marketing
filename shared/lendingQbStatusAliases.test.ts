import { describe, expect, it } from 'vitest'
import {
  LENDINGQB_STANDARD_STATUSES,
  canonicalLendingQbStatusKey,
  lendingQbStatusKeysForCanonical,
  lendingQbCategoryOfKey,
  lendingQbCanonicalFromToken,
  lendingQbStatusDisplayLabel,
  lendingQbStatusToken,
  lendingQbStatusTokensFromStatuses
} from './lendingQbStatusCategories'
import { categoryTokensFromStatuses } from './marketingStatusCategories'
import { loanStatusKeyMatchesStatusRuleTokens } from './campaignStatusRules'

describe('LendingQB status aliases', () => {
  it('shows "Lead New" as "New Lead"', () => {
    expect(lendingQbStatusDisplayLabel('Lead New')).toBe('New Lead')
    expect(lendingQbStatusDisplayLabel('LQB Processing')).toBe('Processing')
  })

  it('folds "Lead New" into "New Lead" so they are one status', () => {
    expect(canonicalLendingQbStatusKey('Lead New')).toBe('new lead')
    expect(canonicalLendingQbStatusKey('New Lead')).toBe('new lead')
    expect(lendingQbCategoryOfKey(canonicalLendingQbStatusKey('Lead New'))).toBe('new_active_leads')
  })

  it('drops the optional "Loan " prefix so "Loan Open" and "LQB Loan Open" are one status', () => {
    expect(canonicalLendingQbStatusKey('Loan Open')).toBe('open')
    expect(canonicalLendingQbStatusKey('LQB Loan Open')).toBe('open')
  })

  it('expands an alias token to every spelling for the Mongo $in query', () => {
    const keys = lendingQbStatusKeysForCanonical('new lead')
    expect(keys).toEqual(expect.arrayContaining(['new lead', 'lead new', 'loan new lead', 'loan lead new']))
  })

  it('a rule on "New Lead" matches a contact whose status is "Lead New"', () => {
    expect(loanStatusKeyMatchesStatusRuleTokens('lead new', ['status:new lead'])).toBe(true)
    expect(loanStatusKeyMatchesStatusRuleTokens('new lead', ['status:lead new'])).toBe(true)
  })

  it('does not merge unrelated statuses', () => {
    expect(loanStatusKeyMatchesStatusRuleTokens('processing', ['status:new lead'])).toBe(false)
  })
})

describe('standard statuses per group', () => {
  it('every listed status maps to the group it is listed under', () => {
    for (const [group, labels] of Object.entries(LENDINGQB_STANDARD_STATUSES)) {
      for (const label of labels) {
        expect(
          lendingQbCategoryOfKey(canonicalLendingQbStatusKey(label)),
          `${label} should be in ${group}`
        ).toBe(group)
      }
    }
  })

  it('lists each status once (no two names fold into the same status)', () => {
    const keys = Object.values(LENDINGQB_STANDARD_STATUSES)
      .flat()
      .map((label) => canonicalLendingQbStatusKey(label))
    expect(new Set(keys).size).toBe(keys.length)
  })

  it('has the five groups with 5, 13, 5, 4 and 2 statuses', () => {
    expect(LENDINGQB_STANDARD_STATUSES.new_active_leads).toHaveLength(5)
    expect(LENDINGQB_STANDARD_STATUSES.active_borrowers).toHaveLength(13)
    expect(LENDINGQB_STANDARD_STATUSES.past_clients).toHaveLength(5)
    expect(LENDINGQB_STANDARD_STATUSES.inactive_leads).toHaveLength(4)
    expect(LENDINGQB_STANDARD_STATUSES.on_hold).toHaveLength(2)
  })
})

describe('specific-status tokens (Advanced Recipient Filtering)', () => {
  it('builds one token per status, whatever its spelling', () => {
    expect(lendingQbStatusToken('New Lead')).toBe('loanstatus:new lead')
    expect(lendingQbStatusToken('Lead New')).toBe('loanstatus:new lead')
    expect(lendingQbStatusToken('Loan Funded')).toBe(lendingQbStatusToken('Funded'))
  })

  it('reads the status back out of a token, and ignores anything else', () => {
    expect(lendingQbCanonicalFromToken('loanstatus:new lead')).toBe('new lead')
    expect(lendingQbCanonicalFromToken('LOANSTATUS:Lead New')).toBe('new lead')
    expect(lendingQbCanonicalFromToken('category:new_active_leads')).toBeNull()
    expect(lendingQbCanonicalFromToken('new_lead')).toBeNull()
    expect(lendingQbCanonicalFromToken('loanstatus:')).toBeNull()
  })

  it('every standard status round-trips to its own group', () => {
    for (const [group, labels] of Object.entries(LENDINGQB_STANDARD_STATUSES)) {
      for (const label of labels) {
        const key = lendingQbCanonicalFromToken(lendingQbStatusToken(label))!
        expect(lendingQbCategoryOfKey(key)).toBe(group)
      }
    }
  })

  it('keeps specific statuses apart from group tokens when restoring a saved list', () => {
    const saved = ['category:past_clients', 'loanstatus:new lead', 'loanstatus:lead new']
    expect(categoryTokensFromStatuses(saved)).toEqual(['category:past_clients'])
    expect(lendingQbStatusTokensFromStatuses(saved)).toEqual(['loanstatus:new lead'])
  })
})
