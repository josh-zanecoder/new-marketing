export const FLYER_PRINT_BLOCKED_NOT_APPROVED_MESSAGE =
  'This flyer must be approved before you can print it.' as const

export const FLYER_APPROVAL_DISABLED_MESSAGE =
  'AI flyer approval is disabled for this tenant.' as const

export const FLYER_APPROVE_FORBIDDEN_MESSAGE =
  'You do not have permission to approve flyers.' as const

/** Max length for approver notes (approve or save-without-reject). */
export const FLYER_APPROVAL_NOTES_MAX_LENGTH = 2000 as const

export const FLYER_APPROVAL_NOTES_LABEL = 'Notes (optional)' as const

export const FLYER_APPROVAL_NOTES_PLACEHOLDER =
  'Compliance feedback, branding notes, or next steps…' as const

export const FLYER_APPROVAL_NOTES_SAVE_LABEL = 'Save note' as const

export const FLYER_APPROVAL_NOTES_SAVED_TOAST = 'Note saved' as const

/** Preview note on a flyer that still needs an approver. */
export const FLYER_PENDING_APPROVAL_NOTE_TITLE = 'Waiting for approval' as const

export const FLYER_PENDING_APPROVAL_NOTE_BODY =
  'This flyer needs approval first. An approver will review it before it can be printed.' as const

export const AI_FLYER_CREATED_TOAST = 'Flyer generated' as const

export const AI_FLYER_CREATED_PENDING_APPROVAL_TOAST =
  'Flyer generated and sent for approval first' as const

/** Open pending flyer in the full-screen preview lightbox. */
export const FLYER_APPROVAL_FULL_VIEW_LABEL = 'Full view' as const