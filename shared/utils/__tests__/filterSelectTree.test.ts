import { describe, expect, it } from 'vitest'
import {
  flattenTreeOptions,
  parentValueOf,
  selectedTreeLabel,
  visibleTreeRows,
  type TreeOption
} from '../filterSelectTree'

const options: TreeOption[] = [
  { value: 'all', label: 'All loan statuses' },
  {
    value: 'active',
    label: 'Active Borrowers',
    children: [
      { value: 'loanstatus:processing', label: 'Processing' },
      { value: 'loanstatus:clear to close', label: 'Clear to Close' }
    ]
  },
  {
    value: 'past',
    label: 'Past Clients',
    children: [{ value: 'loanstatus:funded', label: 'Funded' }]
  }
]

describe('visibleTreeRows', () => {
  it('shows only the top level while every group is collapsed', () => {
    const rows = visibleTreeRows(options, '', new Set())
    expect(rows.map((r) => r.option.value)).toEqual(['all', 'active', 'past'])
    expect(rows.every((r) => r.depth === 0)).toBe(true)
  })

  it('flags which rows have a chevron', () => {
    const rows = visibleTreeRows(options, '', new Set())
    expect(rows.map((r) => r.hasChildren)).toEqual([false, true, true])
  })

  it('opens only the expanded group, with its statuses indented right after it', () => {
    const rows = visibleTreeRows(options, '', new Set(['active']))
    expect(rows.map((r) => `${r.depth}:${r.option.label}`)).toEqual([
      '0:All loan statuses',
      '0:Active Borrowers',
      '1:Processing',
      '1:Clear to Close',
      '0:Past Clients'
    ])
    expect(rows[1]!.expanded).toBe(true)
    expect(rows[4]!.expanded).toBe(false)
  })

  it('searching shows a matching status under its group even when collapsed', () => {
    const rows = visibleTreeRows(options, 'funded', new Set())
    expect(rows.map((r) => r.option.label)).toEqual(['Past Clients', 'Funded'])
  })

  it('searching a group name keeps the group, collapsed unless a status also matches', () => {
    const rows = visibleTreeRows(options, 'borrowers', new Set())
    expect(rows.map((r) => r.option.label)).toEqual(['Active Borrowers'])
  })

  it('returns nothing when there is no match', () => {
    expect(visibleTreeRows(options, 'zzz', new Set())).toEqual([])
  })
})

describe('helpers', () => {
  it('flattens both levels', () => {
    expect(flattenTreeOptions(options).map((o) => o.label)).toEqual([
      'All loan statuses',
      'Active Borrowers',
      'Processing',
      'Clear to Close',
      'Past Clients',
      'Funded'
    ])
  })

  it('finds the group of a nested option', () => {
    expect(parentValueOf(options, 'loanstatus:funded')).toBe('past')
    expect(parentValueOf(options, 'active')).toBeNull()
  })

  it('labels a nested pick with its group', () => {
    expect(selectedTreeLabel(options, 'loanstatus:processing')).toBe('Active Borrowers · Processing')
    expect(selectedTreeLabel(options, 'past')).toBe('Past Clients')
    expect(selectedTreeLabel(options, 'unknown')).toBe('All loan statuses')
    expect(selectedTreeLabel([], 'x')).toBe('Select…')
  })
})
