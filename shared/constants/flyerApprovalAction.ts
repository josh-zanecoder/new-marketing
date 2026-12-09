/** Which approvals-card action is in flight (drives per-button spinners). */
export const FLYER_APPROVAL_ACTION_APPROVE = 'approve' as const
export const FLYER_APPROVAL_ACTION_SAVE_NOTE = 'save-note' as const
export const FLYER_APPROVAL_ACTION_REJECT = 'reject' as const

export type FlyerApprovalAction =
  | typeof FLYER_APPROVAL_ACTION_APPROVE
  | typeof FLYER_APPROVAL_ACTION_SAVE_NOTE
  | typeof FLYER_APPROVAL_ACTION_REJECT
