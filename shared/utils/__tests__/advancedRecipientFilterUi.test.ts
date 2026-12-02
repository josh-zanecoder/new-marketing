import { describe, expect, it } from 'vitest'
import {
  addDedicatedFilterRow,
  addressDropdownPlaceholder,
  floatingMenuStyle,
  isFilterAudienceSendable,
  statusTriggerLabel,
  toggleEmailSelection,
  withBuiltinFiltersForAudience
} from '../advancedRecipientFilterUi'

describe('isFilterAudienceSendable', () => {
  it('needs a ready filter with at least one person', () => {
    expect(isFilterAudienceSendable({ ready: true, total: 3 })).toBe(true)
    expect(isFilterAudienceSendable({ ready: true, total: 0 })).toBe(false)
    expect(isFilterAudienceSendable({ ready: false, total: 3 })).toBe(false)
  })

  it('never trusts an old count while a new one is being fetched', () => {
    expect(isFilterAudienceSendable({ ready: true, total: 240, counting: true })).toBe(false)
    expect(isFilterAudienceSendable({ ready: true, total: 240, counting: false })).toBe(true)
  })
})

describe('withBuiltinFiltersForAudience', () => {
  const isBuiltin = (id: string) => id.startsWith('builtin:')
  const registered = { id: 'r1', contactType: 'borrower', property: 'company', propertyType: 'text' }
  const stateA = { id: 'builtin:state', property: 'state', propertyType: 'select' }
  const stateB = { id: 'builtin:state', property: 'state', propertyType: 'select', note: 'B' }

  it('replaces the previous type builtins instead of stacking them', () => {
    const afterA = withBuiltinFiltersForAudience([registered], [stateA], 'borrower', isBuiltin)
    const afterB = withBuiltinFiltersForAudience(afterA, [stateB], 'agent', isBuiltin)
    expect(afterB.filter((f) => f.id === 'builtin:state')).toEqual([stateB])
  })

  it('going A -> B -> A gives A its own builtins back', () => {
    const afterA = withBuiltinFiltersForAudience([registered], [stateA], 'borrower', isBuiltin)
    const afterB = withBuiltinFiltersForAudience(afterA, [stateB], 'agent', isBuiltin)
    const backToA = withBuiltinFiltersForAudience(afterB, [stateA], 'borrower', isBuiltin)
    expect(backToA.find((f) => f.id === 'builtin:state')).toBe(stateA)
    expect(backToA).toContain(registered)
  })

  it('does not offer a field the tenant already registered for this type', () => {
    const own = { id: 'r2', contactType: 'borrower', property: 'state', propertyType: 'select' }
    const result = withBuiltinFiltersForAudience([own], [stateA], 'Borrower', isBuiltin)
    expect(result).toEqual([own])
  })
})

describe('addDedicatedFilterRow', () => {
  const isDedicated = (id: string) => id.startsWith('builtin:')
  const opts = { isDedicated, emailId: 'builtin:email' }
  const state = { recipientFilterId: 'builtin:state', listPropertyValue: 'CA' }

  it('starts a group when there are none', () => {
    const groups: { rows: typeof state[]; joins: string[] }[] = []
    addDedicatedFilterRow(groups, [], state, opts)
    expect(groups).toEqual([{ rows: [state], joins: [] }])
  })

  it('reuses a group that only holds address filters', () => {
    const city = { recipientFilterId: 'builtin:city', listPropertyValue: 'LA' }
    const groups = [{ rows: [city], joins: [] as string[] }]
    addDedicatedFilterRow(groups, [], state, opts)
    expect(groups).toHaveLength(1)
    expect(groups[0]!.rows).toEqual([city, state])
  })

  it('does not put it in a "More filters" group (that left an unfixable blank join)', () => {
    const more = { recipientFilterId: 'custom-1', listPropertyValue: 'x' }
    const groups = [{ rows: [more], joins: [] as string[] }]
    const groupJoins: string[] = []
    addDedicatedFilterRow(groups, groupJoins, state, opts)
    expect(groups).toHaveLength(2)
    expect(groups[0]!.rows).toEqual([more])
    expect(groups[1]!.rows).toEqual([state])
    expect(groupJoins).toEqual(['and'])
  })

  it('does not mix it into the picked-emails group (those are joined with Or)', () => {
    const email = { recipientFilterId: 'builtin:email', listPropertyValue: 'a@x.com' }
    const groups = [{ rows: [email], joins: [] as string[] }]
    const groupJoins: string[] = []
    addDedicatedFilterRow(groups, groupJoins, state, opts)
    expect(groups.map((g) => g.rows.map((r) => r.recipientFilterId))).toEqual([
      ['builtin:email'],
      ['builtin:state']
    ])
    expect(groupJoins).toEqual(['and'])
  })

  it('keeps an existing group join', () => {
    const more = { recipientFilterId: 'custom-1', listPropertyValue: 'x' }
    const groups = [{ rows: [more], joins: [] as string[] }]
    const groupJoins = ['or']
    addDedicatedFilterRow(groups, groupJoins, state, opts)
    expect(groupJoins).toEqual(['or'])
  })
})

describe('statusTriggerLabel', () => {
  it('says All Status until something is picked', () => {
    expect(statusTriggerLabel([])).toBe('All Status')
  })

  it('shows the picked status, and how many more', () => {
    expect(statusTriggerLabel(['Lead New'])).toBe('Lead New')
    expect(statusTriggerLabel(['Lead New', 'Funded', 'Processing'])).toBe('Lead New +2 more')
  })
})

describe('toggleEmailSelection', () => {
  it('adds an email that is not chosen yet', () => {
    expect(toggleEmailSelection(['a@x.com'], 'b@x.com')).toEqual(['a@x.com', 'b@x.com'])
  })

  it('takes a chosen email off again, ignoring letter case', () => {
    expect(toggleEmailSelection(['a@x.com', 'b@x.com'], 'A@X.com')).toEqual(['b@x.com'])
  })

  it('ignores a blank email and does not change the input', () => {
    const current = ['a@x.com']
    expect(toggleEmailSelection(current, '  ')).toEqual(['a@x.com'])
    toggleEmailSelection(current, 'b@x.com')
    expect(current).toEqual(['a@x.com'])
  })
})

describe('floatingMenuStyle', () => {
  const viewport = { width: 1000, height: 800 }

  it('opens below the field when there is room', () => {
    const style = floatingMenuStyle({ top: 100, bottom: 140, left: 50, width: 300 }, viewport)
    expect(style).toMatchObject({ top: '144px', left: '50px', width: '300px', maxHeight: '240px' })
    expect(style.bottom).toBeUndefined()
  })

  it('opens above the field near the bottom of the screen (the case that was cut off)', () => {
    const style = floatingMenuStyle({ top: 700, bottom: 740, left: 50, width: 300 }, viewport)
    expect(style.top).toBeUndefined()
    expect(style.bottom).toBe('104px')
  })

  it('stays inside the screen and never gets tiny', () => {
    const style = floatingMenuStyle({ top: 20, bottom: 790, left: 900, width: 300 }, viewport)
    expect(style.left).toBe('692px')
    expect(parseInt(style.maxHeight!)).toBeGreaterThanOrEqual(120)
  })
})

describe('addressDropdownPlaceholder', () => {
  it('shows the normal placeholder when there are values', () => {
    expect(addressDropdownPlaceholder('All states', 'State', true)).toBe('All states')
  })

  it('says why the list is empty instead of hiding the field', () => {
    expect(addressDropdownPlaceholder('All ZIP codes', 'ZIP code', false)).toBe('No zip code on your contacts yet')
  })
})
