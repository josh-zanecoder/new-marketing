import { isAiFlyerPrintableStatus } from '../aiFlyerApproval'
import { FLYER_SHARE_BLOCKED_NOT_APPROVED_MESSAGE } from '../constants/flyerShareCopy'

export type AssertFlyerShareAllowedInput = {
  /** Superadmin require-AI-flyer-approval flag. */
  approvalRequired: boolean
  approvalStatus?: string | null
}

/**
 * When approval is required, share is only allowed for approved (or legacy) status.
 * When the flag is off, share is always allowed from an approval standpoint.
 */
export function isFlyerShareAllowedByApproval(input: AssertFlyerShareAllowedInput): boolean {
  if (!input.approvalRequired) return true
  return isAiFlyerPrintableStatus(input.approvalStatus)
}

/** Returns a user-facing message when share is blocked; otherwise null. */
export function flyerShareBlockedMessage(input: AssertFlyerShareAllowedInput): string | null {
  if (isFlyerShareAllowedByApproval(input)) return null
  return FLYER_SHARE_BLOCKED_NOT_APPROVED_MESSAGE
}
