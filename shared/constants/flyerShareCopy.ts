/** Copy / limits for Share flyer to contact. */

export const FLYER_SHARE_MAX_CONTACTS = 25 as const

/** Share email subject is the flyer name (no prefix), capped at this length. */
export const FLYER_SHARE_SUBJECT_MAX_LENGTH = 200 as const

export const FLYER_SHARE_BLOCKED_NOT_APPROVED_MESSAGE =
  'This flyer must be approved before you can share it with contacts.' as const

export const FLYER_SHARE_FORBIDDEN_MESSAGE =
  'You do not have permission to share flyers with contacts.' as const

export const FLYER_SHARE_TENANT_DISABLED_MESSAGE =
  'Sharing flyers with contacts is disabled for this tenant.' as const

export const FLYER_SHARE_NO_CONTACTS_MESSAGE =
  'Select at least one contact with an email address.' as const

export const FLYER_SHARE_TOO_MANY_CONTACTS_MESSAGE =
  `You can share with up to ${FLYER_SHARE_MAX_CONTACTS} contacts at a time.` as const

export const FLYER_SHARE_NO_IMAGE_MESSAGE =
  'This flyer has no public image URL to embed in email.' as const

export const FLYER_SHARE_SENDER_MISSING_MESSAGE =
  'Configure a default campaign sender email before sharing flyers.' as const

export const FLYER_SHARE_BUTTON_LABEL = 'Share' as const

export const FLYER_SHARE_MODAL_TITLE = 'Share flyer with contacts' as const

export const FLYER_SHARE_MODAL_SUBTITLE =
  'Email this flyer to selected contacts from your Marketing CRM.' as const

export const FLYER_SHARE_SEND_LABEL = 'Send flyer' as const

export const FLYER_SHARE_SUCCESS_TOAST = 'Flyer shared' as const
