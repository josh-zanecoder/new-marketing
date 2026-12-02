import { describe, expect, it } from 'vitest'
import {
  LOAN_STATUS_FILTER_NONE,
  buildLoanStatusFilterOptions,
  contactMatchesLoanStatusFilter,
  flatLoanStatusFilterOptions
} from '../contactLoanStatusFilter'

const rows = [
  { loanStatus: 'Processing', loanStatusCategory: 'active_borrowers' },
  { loanStatus: 'LQB Processing', loanStatusCategory: 'active_borrowers' },
  { loanStatus: 'Clear to Close', loanStatusCategory: 'active_borrowers' },
  { loanStatus: 'Lead New', loanStatusCategory: 'new_active_leads' },
  { loanStatus: 'Something Custom', loanStatusCategory: null },
  { loanStatus: '', loanStatusCategory: null },
  { loanStatus: null, loanStatusCategory: null }
]

describe('buildLoanStatusFilterOptions', () => {
  const options = buildLoanStatusFilterOptions(rows)
  const group = (value: string) => options.find((o) => o.value === value)!

  it('keeps the order: All, the five groups, then No loan status', () => {
    expect(options.map((o) => o.value)).toEqual([
      'all',
      'new_active_leads',
      'active_borrowers',
      'past_clients',
      'inactive_leads',
      'on_hold',
      LOAN_STATUS_FILTER_NONE
    ])
  })

  it('nests the specific statuses under their group, in the standard order', () => {
    expect(group('active_borrowers').children!.map((c) => c.label).slice(0, 3)).toEqual([
      'Loan Open',
      'Pre-Processing',
      'Processing'
    ])
  })

  it('lists standard statuses even when nobody has them yet', () => {
    const empty = buildLoanStatusFilterOptions([])
    const funded = empty.find((o) => o.value === 'past_clients')!.children!
    expect(funded.map((c) => c.label)).toContain('Funded')
    expect(funded.every((c) => c.count === 0)).toBe(true)
  })

  it('counts contacts per status and per group; spellings of one status are merged', () => {
    const processing = group('active_borrowers').children!.find((c) => c.label === 'Processing')!
    expect(processing.count).toBe(2)
    expect(group('active_borrowers').count).toBe(3)
    expect(group('new_active_leads').children!.find((c) => c.label === 'New Lead')!.count).toBe(1)
  })

  it('counts everyone for All and only blank statuses for No loan status', () => {
    expect(group('all').count).toBe(rows.length)
    expect(group(LOAN_STATUS_FILTER_NONE).count).toBe(2)
  })

  it('adds a status that is not in the standard list under its own group', () => {
    const extra = buildLoanStatusFilterOptions([
      { loanStatus: 'Preapproval', loanStatusCategory: 'new_active_leads' }
    ])
    const labels = extra.find((o) => o.value === 'new_active_leads')!.children!.map((c) => c.label)
    expect(labels).toContain('Preapproval')
  })

  it('only groups have children', () => {
    expect(group('all').children).toBeUndefined()
    expect(group(LOAN_STATUS_FILTER_NONE).children).toBeUndefined()
  })
})

describe('contactMatchesLoanStatusFilter', () => {
  const [processing, lqbProcessing, ctc, leadNew, custom, blank] = rows as Array<
    (typeof rows)[number]
  >

  it('All matches everyone', () => {
    expect(rows.every((r) => contactMatchesLoanStatusFilter(r, 'all'))).toBe(true)
  })

  it('a group matches every status inside it', () => {
    expect(contactMatchesLoanStatusFilter(processing!, 'active_borrowers')).toBe(true)
    expect(contactMatchesLoanStatusFilter(ctc!, 'active_borrowers')).toBe(true)
    expect(contactMatchesLoanStatusFilter(leadNew!, 'active_borrowers')).toBe(false)
  })

  it('one specific status matches only that status, whatever its spelling', () => {
    const [token] = buildLoanStatusFilterOptions([])
      .find((o) => o.value === 'active_borrowers')!
      .children!.filter((c) => c.label === 'Processing')
      .map((c) => c.value)
    expect(contactMatchesLoanStatusFilter(processing!, token!)).toBe(true)
    expect(contactMatchesLoanStatusFilter(lqbProcessing!, token!)).toBe(true)
    expect(contactMatchesLoanStatusFilter(ctc!, token!)).toBe(false)
  })

  it('New Lead also matches the native "Lead New" spelling', () => {
    const token = buildLoanStatusFilterOptions([])
      .find((o) => o.value === 'new_active_leads')!
      .children!.find((c) => c.label === 'New Lead')!.value
    expect(contactMatchesLoanStatusFilter(leadNew!, token)).toBe(true)
  })

  it('No loan status matches blank and missing statuses only', () => {
    expect(contactMatchesLoanStatusFilter(blank!, LOAN_STATUS_FILTER_NONE)).toBe(true)
    expect(contactMatchesLoanStatusFilter({ loanStatus: null }, LOAN_STATUS_FILTER_NONE)).toBe(true)
    expect(contactMatchesLoanStatusFilter(custom!, LOAN_STATUS_FILTER_NONE)).toBe(false)
  })

  it('a contact with no status never matches a specific status', () => {
    expect(contactMatchesLoanStatusFilter(blank!, 'loanstatus:processing')).toBe(false)
  })
})

describe('flatLoanStatusFilterOptions (tenants without Advanced Recipient Filtering)', () => {
  it('is the classic list: no nested statuses, no counts', () => {
    const options = flatLoanStatusFilterOptions()
    expect(options.map((o) => o.value)).toEqual([
      'all',
      'new_active_leads',
      'active_borrowers',
      'past_clients',
      'inactive_leads',
      'on_hold',
      LOAN_STATUS_FILTER_NONE
    ])
    expect(options.every((o) => Object.keys(o).sort().join() === 'label,value')).toBe(true)
  })
})
