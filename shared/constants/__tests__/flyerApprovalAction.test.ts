import { describe, expect, it } from 'vitest'
import {
  FLYER_APPROVAL_ACTION_APPROVE,
  FLYER_APPROVAL_ACTION_REJECT,
  FLYER_APPROVAL_ACTION_SAVE_NOTE
} from '../flyerApprovalAction'

describe('flyerApprovalAction', () => {
  it('has distinct action ids', () => {
    const ids = [FLYER_APPROVAL_ACTION_APPROVE, FLYER_APPROVAL_ACTION_SAVE_NOTE, FLYER_APPROVAL_ACTION_REJECT]
    expect(new Set(ids).size).toBe(3)
  })
})
