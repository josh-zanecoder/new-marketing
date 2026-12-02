import { describe, expect, it } from 'vitest'
import { describeStatusRuleEdit } from '../ruleEdit'

const stored = {
  enabled: true,
  statuses: ['category:new_active_leads', 'status:lead new'],
  campaignId: 'camp1',
  includeExisting: false
}
const same = {
  enabled: true,
  kind: 'enroll' as const,
  statuses: ['status:lead new', 'category:new_active_leads'],
  campaignId: 'camp1',
  includeExisting: false
}

describe('describeStatusRuleEdit', () => {
  it('a rename or reordered statuses keeps the rule history', () => {
    expect(describeStatusRuleEdit(stored, same)).toEqual({
      campaignChanged: false,
      switchedOn: false,
      restartClock: false
    })
  })

  it('changing the statuses restarts the clock', () => {
    expect(describeStatusRuleEdit(stored, { ...same, statuses: ['status:lead new'] }).restartClock).toBe(true)
  })

  it('changing "include existing" restarts the clock', () => {
    expect(describeStatusRuleEdit(stored, { ...same, includeExisting: true }).restartClock).toBe(true)
  })

  it('pointing an enroll rule at another campaign restarts the clock and flags the campaign', () => {
    const res = describeStatusRuleEdit(stored, { ...same, campaignId: 'camp2' })
    expect(res).toMatchObject({ campaignChanged: true, restartClock: true })
  })

  it('an exclude rule never counts as a campaign change', () => {
    const res = describeStatusRuleEdit(
      { ...stored, campaignId: '' },
      { ...same, kind: 'exclude', campaignId: '' }
    )
    expect(res.campaignChanged).toBe(false)
  })

  it('switching a paused rule on restarts the clock even when nothing else changed', () => {
    const res = describeStatusRuleEdit({ ...stored, enabled: false }, same)
    expect(res).toMatchObject({ switchedOn: true, restartClock: true })
  })

  it('never restarts the clock for a rule that is being left off', () => {
    const res = describeStatusRuleEdit(stored, { ...same, enabled: false, statuses: ['status:x'] })
    expect(res.restartClock).toBe(false)
  })
})
