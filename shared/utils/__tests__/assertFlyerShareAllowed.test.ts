import { describe, expect, it } from 'vitest'
import { FLYER_SHARE_BLOCKED_NOT_APPROVED_MESSAGE } from '../../constants/flyerShareCopy'
import {
  flyerShareBlockedMessage,
  isFlyerShareAllowedByApproval
} from '../assertFlyerShareAllowed'

describe('assertFlyerShareAllowed', () => {
  it('allows share when approval is not required', () => {
    expect(
      isFlyerShareAllowedByApproval({
        approvalRequired: false,
        approvalStatus: 'pending_approval'
      })
    ).toBe(true)
    expect(
      flyerShareBlockedMessage({
        approvalRequired: false,
        approvalStatus: 'pending_approval'
      })
    ).toBeNull()
  })

  it('blocks pending/rejected when approval is required', () => {
    expect(
      isFlyerShareAllowedByApproval({
        approvalRequired: true,
        approvalStatus: 'pending_approval'
      })
    ).toBe(false)
    expect(
      flyerShareBlockedMessage({
        approvalRequired: true,
        approvalStatus: 'rejected'
      })
    ).toBe(FLYER_SHARE_BLOCKED_NOT_APPROVED_MESSAGE)
  })

  it('allows approved and legacy missing status when required', () => {
    expect(
      isFlyerShareAllowedByApproval({
        approvalRequired: true,
        approvalStatus: 'approved'
      })
    ).toBe(true)
    expect(
      isFlyerShareAllowedByApproval({
        approvalRequired: true,
        approvalStatus: null
      })
    ).toBe(true)
  })
})
