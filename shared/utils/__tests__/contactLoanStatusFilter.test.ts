import { describe, expect, it } from 'vitest'
import {
  LOAN_STATUS_FILTER_LOAN_APPLICATION,
  LOAN_STATUS_FILTER_NONE,
  buildLoanStatusFilterOptions,
  contactMatchesLoanStatusFilter,
  flatLoanStatusFilterOptions,
  sortContactsByLoanStatus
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

describe('sortContactsByLoanStatus', () => {
  it('orders rows by loan status category, with Loan application second to last and No loan status last', () => {
    const input = [
      { id: 'none-1', loanStatus: '', loanStatusCategory: null, applicationNumber: '' },
      { id: 'app-1', loanStatus: '', loanStatusCategory: null, applicationNumber: 'APP000001' },
      { id: 'hold', loanStatus: 'On Hold', loanStatusCategory: 'on_hold' },
      { id: 'unmapped', loanStatus: 'Loan Document Check', loanStatusCategory: null },
      { id: 'inactive', loanStatus: 'Dead', loanStatusCategory: 'inactive_leads' },
      { id: 'past', loanStatus: 'Funded', loanStatusCategory: 'past_clients' },
      { id: 'active-1', loanStatus: 'Loan Open', loanStatusCategory: 'active_borrowers' },
      { id: 'lead-1', loanStatus: 'Lead New', loanStatusCategory: 'new_active_leads' },
      { id: 'none-2', loanStatus: '', loanStatusCategory: null, applicationNumber: '' },
      { id: 'active-2', loanStatus: 'Processing', loanStatusCategory: 'active_borrowers' },
      { id: 'app-2', loanStatus: '', loanStatusCategory: null, applicationNumber: 'APP000002' },
      { id: 'lead-2', loanStatus: 'Pre-Qual', loanStatusCategory: 'new_active_leads' }
    ]
    const sorted = sortContactsByLoanStatus(input)
    expect(sorted.map((r) => r.id)).toEqual([
      'lead-1',
      'lead-2',
      'active-1',
      'active-2',
      'past',
      'inactive',
      'hold',
      'unmapped',
      'app-1',
      'app-2',
      'none-1',
      'none-2'
    ])
  })
})

describe('Loan application option (Advanced Recipient Filtering, loanApplication: true)', () => {
  const mode = { loanApplication: true }
  const withApp = { loanStatus: '', loanStatusCategory: null, applicationNumber: 'APP000001' }
  const blankApp = { loanStatus: '', loanStatusCategory: null, applicationNumber: '' }
  const data = [withApp, blankApp, { loanStatus: 'Processing', loanStatusCategory: 'active_borrowers', applicationNumber: 'APP000009' }]

  it('adds Loan application between the groups and No loan status', () => {
    const values = buildLoanStatusFilterOptions(data, mode).map((o) => o.value)
    expect(values.slice(-2)).toEqual([LOAN_STATUS_FILTER_LOAN_APPLICATION, LOAN_STATUS_FILTER_NONE])
  })

  it('counts application-only contacts as Loan application and not as No loan status', () => {
    const options = buildLoanStatusFilterOptions(data, mode)
    expect(options.find((o) => o.value === LOAN_STATUS_FILTER_LOAN_APPLICATION)!.count).toBe(1)
    expect(options.find((o) => o.value === LOAN_STATUS_FILTER_NONE)!.count).toBe(1)
  })

  it('Loan application matches only contacts with no status and an application number', () => {
    expect(contactMatchesLoanStatusFilter(withApp, LOAN_STATUS_FILTER_LOAN_APPLICATION, mode)).toBe(true)
    expect(contactMatchesLoanStatusFilter(blankApp, LOAN_STATUS_FILTER_LOAN_APPLICATION, mode)).toBe(false)
    expect(contactMatchesLoanStatusFilter(data[2]!, LOAN_STATUS_FILTER_LOAN_APPLICATION, mode)).toBe(false)
  })

  it('No loan status excludes application-number contacts when the mode is on', () => {
    expect(contactMatchesLoanStatusFilter(blankApp, LOAN_STATUS_FILTER_NONE, mode)).toBe(true)
    expect(contactMatchesLoanStatusFilter(withApp, LOAN_STATUS_FILTER_NONE, mode)).toBe(false)
  })

  it('without the mode the list and matching are unchanged (other tenants)', () => {
    expect(buildLoanStatusFilterOptions(data).map((o) => o.value)).not.toContain(LOAN_STATUS_FILTER_LOAN_APPLICATION)
    expect(contactMatchesLoanStatusFilter(withApp, LOAN_STATUS_FILTER_NONE)).toBe(true)
    expect(flatLoanStatusFilterOptions().map((o) => o.value)).not.toContain(LOAN_STATUS_FILTER_LOAN_APPLICATION)
    expect(flatLoanStatusFilterOptions(mode).map((o) => o.value)).toContain(LOAN_STATUS_FILTER_LOAN_APPLICATION)
  })
})
