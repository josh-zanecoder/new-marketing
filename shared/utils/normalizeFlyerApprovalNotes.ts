import { FLYER_APPROVAL_NOTES_MAX_LENGTH } from '../constants/flyerApprovalCopy'

/** Trim and cap approver notes for approve / save-note / reject flows. */
export function normalizeFlyerApprovalNotes(raw: unknown): string {
  if (typeof raw !== 'string') return ''
  return raw.trim().slice(0, FLYER_APPROVAL_NOTES_MAX_LENGTH)
}
