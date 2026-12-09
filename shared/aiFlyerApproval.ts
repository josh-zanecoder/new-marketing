/**
 * AI flyer approval (require-approval flag path).
 * Flag OFF → classic flyers (no approval). Flag ON → AI create/revise → pending until approved.
 */

export const AI_FLYER_APPROVAL_PENDING = 'pending_approval' as const
export const AI_FLYER_APPROVAL_APPROVED = 'approved' as const
export const AI_FLYER_APPROVAL_REJECTED = 'rejected' as const

export const AI_FLYER_APPROVAL_STATUSES = [
  AI_FLYER_APPROVAL_PENDING,
  AI_FLYER_APPROVAL_APPROVED,
  AI_FLYER_APPROVAL_REJECTED
] as const

export type AiFlyerApprovalStatus = (typeof AI_FLYER_APPROVAL_STATUSES)[number]

export function isAiFlyerApprovalStatus(value: unknown): value is AiFlyerApprovalStatus {
  return (
    value === AI_FLYER_APPROVAL_PENDING ||
    value === AI_FLYER_APPROVAL_APPROVED ||
    value === AI_FLYER_APPROVAL_REJECTED
  )
}

/**
 * Effective status for API/UI when flag is ON.
 * Missing/legacy → approved (do not block existing flyers).
 */
export function resolveAiFlyerApprovalStatus(raw: unknown): AiFlyerApprovalStatus {
  if (isAiFlyerApprovalStatus(raw)) return raw
  return AI_FLYER_APPROVAL_APPROVED
}

/** True when Print / share is allowed (approved or approval workflow off). */
export function isAiFlyerPrintableStatus(raw: unknown): boolean {
  return resolveAiFlyerApprovalStatus(raw) === AI_FLYER_APPROVAL_APPROVED
}