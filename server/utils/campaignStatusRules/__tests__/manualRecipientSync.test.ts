import { describe, expect, it } from 'vitest'
import { planManualRecipientSync } from '../manualRecipientSync'

const LOADED = '2026-12-01T10:00:00.000Z'
const BEFORE = new Date('2026-12-01T09:00:00.000Z')
const AFTER = new Date('2026-12-01T10:05:00.000Z')

describe('planManualRecipientSync', () => {
  it('only applies the differences', () => {
    const plan = planManualRecipientSync({
      existing: [{ contact: 'a' }, { contact: 'b' }],
      desired: ['b', 'c'],
      trackOptOuts: false
    })
    expect(plan.toAdd).toEqual(['c'])
    expect(plan.toRemove).toEqual(['a'])
    expect(plan.keptUnseen).toEqual([])
  })

  it('does nothing when the list is unchanged', () => {
    const plan = planManualRecipientSync({
      existing: [{ contact: 'a' }],
      desired: ['a'],
      trackOptOuts: true
    })
    expect(plan).toEqual({ toAdd: [], toRemove: [], optOut: [], clearOptOut: [], keptUnseen: [] })
  })

  it('keeps a person a status rule added after the page loaded', () => {
    const plan = planManualRecipientSync({
      existing: [
        { contact: 'seen', source: 'statusRule', createdAt: BEFORE },
        { contact: 'new', source: 'statusRule', createdAt: AFTER }
      ],
      desired: [],
      loadedAt: LOADED,
      trackOptOuts: true
    })
    expect(plan.keptUnseen).toEqual(['new'])
    expect(plan.toRemove).toEqual(['seen'])
  })

  it('removes a rule-added person who is newer than the page when no load time is known', () => {
    const plan = planManualRecipientSync({
      existing: [{ contact: 'new', source: 'statusRule', createdAt: AFTER }],
      desired: [],
      trackOptOuts: false
    })
    expect(plan.toRemove).toEqual(['new'])
  })

  it('never keeps a hand-picked person just because they are newer than the page', () => {
    const plan = planManualRecipientSync({
      existing: [{ contact: 'mine', source: '', createdAt: AFTER }],
      desired: [],
      loadedAt: LOADED,
      trackOptOuts: false
    })
    expect(plan.toRemove).toEqual(['mine'])
  })

  it('remembers owner removals only when a rule feeds the campaign', () => {
    const input = {
      existing: [{ contact: 'a', source: 'statusRule', createdAt: BEFORE }],
      desired: [] as string[],
      loadedAt: LOADED
    }
    expect(planManualRecipientSync({ ...input, trackOptOuts: true }).optOut).toEqual(['a'])
    expect(planManualRecipientSync({ ...input, trackOptOuts: false }).optOut).toEqual([])
  })

  it('does not remember a person who was kept because the page never saw them', () => {
    const plan = planManualRecipientSync({
      existing: [{ contact: 'new', source: 'statusRule', createdAt: AFTER }],
      desired: [],
      loadedAt: LOADED,
      trackOptOuts: true
    })
    expect(plan.optOut).toEqual([])
  })

  it('forgets an earlier removal when the owner adds the person back by hand', () => {
    const plan = planManualRecipientSync({
      existing: [],
      desired: ['a'],
      trackOptOuts: true
    })
    expect(plan.toAdd).toEqual(['a'])
    expect(plan.clearOptOut).toEqual(['a'])
  })

  it('ignores an unreadable load time', () => {
    const plan = planManualRecipientSync({
      existing: [{ contact: 'new', source: 'statusRule', createdAt: AFTER }],
      desired: [],
      loadedAt: 'not a date',
      trackOptOuts: false
    })
    expect(plan.toRemove).toEqual(['new'])
  })
})
