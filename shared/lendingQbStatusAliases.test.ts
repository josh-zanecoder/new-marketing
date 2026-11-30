import { describe, expect, it } from 'vitest'
import {
  LENDINGQB_STANDARD_STATUSES,
  canonicalLendingQbStatusKey,
  lendingQbStatusKeysForCanonical,
  lendingQbCategoryOfKey
} from './lendingQbStatusCategories'
import { loanStatusKeyMatchesStatusRuleTokens } from './campaignStatusRules'

describe('LendingQB status aliases', () => {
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
