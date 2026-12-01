import { describe, expect, it } from 'vitest'
import {
  isGroupPartiallySelected,
  isStatusSelected,
  toggleGroupSelection,
  toggleStatusSelection
} from './statusRuleSelection'

const GROUP = 'category:new_active_leads'
const A = 'status:new lead'
const B = 'status:contacted'
const C = 'status:pre qual'
const ALL = [A, B, C]

describe('status rule selection', () => {
  it('ticking a group picks it and folds in statuses picked on their own', () => {
    expect(toggleGroupSelection([A, 'status:funded'], GROUP, ALL)).toEqual(['status:funded', GROUP])
  })

  it('unticking a group clears it', () => {
    expect(toggleGroupSelection([GROUP], GROUP, ALL)).toEqual([])
  })

  it('shows every status of a ticked group as picked', () => {
    for (const s of ALL) expect(isStatusSelected([GROUP], s, GROUP)).toBe(true)
    expect(isStatusSelected([], A, GROUP)).toBe(false)
  })

  it('unticking one status of a ticked group keeps the others as an explicit list', () => {
    const next = toggleStatusSelection([GROUP], B, GROUP, ALL)
    expect(next).not.toContain(GROUP)
    expect(next.sort()).toEqual([A, C].sort())
    expect(isStatusSelected(next, B, GROUP)).toBe(false)
    expect(isGroupPartiallySelected(next, GROUP, ALL)).toBe(true)
  })

  it('keeps unrelated picks when unticking inside a ticked group', () => {
    const next = toggleStatusSelection([GROUP, 'category:on_hold'], A, GROUP, ALL)
    expect(next).toContain('category:on_hold')
  })

  it('ticking a single status picks only that status', () => {
    const next = toggleStatusSelection([], A, GROUP, ALL)
    expect(next).toEqual([A])
    expect(isGroupPartiallySelected(next, GROUP, ALL)).toBe(true)
  })

  it('ticking the last missing status folds the list back into the group', () => {
    const next = toggleStatusSelection([A, B], C, GROUP, ALL)
    expect(next).toEqual([GROUP])
  })

  it('unticking a single picked status removes just that one', () => {
    expect(toggleStatusSelection([A, B], A, GROUP, ALL)).toEqual([B])
  })

  it('a status without a group behaves like a plain toggle', () => {
    expect(toggleStatusSelection([], 'status:other', null, [])).toEqual(['status:other'])
    expect(toggleStatusSelection(['status:other'], 'status:other', null, [])).toEqual([])
  })
})
