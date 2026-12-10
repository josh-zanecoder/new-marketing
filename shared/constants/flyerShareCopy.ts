/** Copy / limits for Share flyer to contact. */

export const FLYER_SHARE_MAX_CONTACTS = 25 as const

/** Recipient lists that can be picked in one share. */
export const FLYER_SHARE_MAX_LISTS = 5 as const

/** Unique emails one share may send to (picked contacts + list members). */
export const FLYER_SHARE_MAX_RECIPIENTS = 200 as const

/** Share email subject is the flyer name (no prefix), capped at this length. */
export const FLYER_SHARE_SUBJECT_MAX_LENGTH = 200 as const

export const FLYER_SHARE_BLOCKED_NOT_APPROVED_MESSAGE =
  'This flyer must be approved before you can share it with contacts.' as const

export const FLYER_SHARE_FORBIDDEN_MESSAGE =
  'You do not have permission to share flyers with contacts.' as const

export const FLYER_SHARE_TENANT_DISABLED_MESSAGE =
  'Sharing flyers with contacts is disabled for this tenant.' as const

export const FLYER_SHARE_NO_CONTACTS_MESSAGE =
  'Select at least one contact or recipient list with an email address.' as const

export const FLYER_SHARE_TOO_MANY_CONTACTS_MESSAGE =
  `You can share with up to ${FLYER_SHARE_MAX_CONTACTS} contacts at a time.` as const

export const FLYER_SHARE_TOO_MANY_LISTS_MESSAGE =
  `You can share with up to ${FLYER_SHARE_MAX_LISTS} recipient lists at a time.` as const

export const FLYER_SHARE_TOO_MANY_RECIPIENTS_MESSAGE =
  `This share reaches more than ${FLYER_SHARE_MAX_RECIPIENTS} people. Pick fewer contacts or smaller lists, or send a campaign instead.` as const

export const FLYER_SHARE_NO_IMAGE_MESSAGE =
  'This flyer has no public image URL to embed in email.' as const

export const FLYER_SHARE_SENDER_MISSING_MESSAGE =
  'Configure a default campaign sender email before sharing flyers.' as const

export const FLYER_SHARE_BUTTON_LABEL = 'Share' as const

export const FLYER_SHARE_MODAL_TITLE = 'Share flyer with contacts' as const

export const FLYER_SHARE_MODAL_SUBTITLE =
  'Email this flyer to selected contacts or recipient lists from your Marketing CRM.' as const

export const FLYER_SHARE_CONTACTS_SEARCH_PLACEHOLDER = 'Search by name or email…' as const

export const FLYER_SHARE_LISTS_SEARCH_PLACEHOLDER = 'Search recipient lists…' as const

export const FLYER_SHARE_NO_LISTS_MESSAGE = 'No recipient lists with contacts found.' as const

export const FLYER_SHARE_NO_LISTS_MATCH_MESSAGE = 'No recipient lists match your search.' as const

/** Footer for the list tab: "2 / 5 lists selected". */
export const FLYER_SHARE_LISTS_SELECTED_SUFFIX = 'lists selected' as const

/** Row meta: "128 contacts". */
export function flyerShareListMemberLabel(count: number): string {
  return `${count} ${count === 1 ? 'contact' : 'contacts'}`
}

export const FLYER_SHARE_SEND_LABEL = 'Send flyer' as const


/** Members fetched per page when a list is expanded in the Share modal (API max 100). */
export const FLYER_SHARE_LIST_MEMBERS_PAGE_SIZE = 50 as const

export const FLYER_SHARE_LIST_MEMBERS_SHOW_LABEL = 'Show recipients' as const

export const FLYER_SHARE_LIST_MEMBERS_HIDE_LABEL = 'Hide recipients' as const

export const FLYER_SHARE_LIST_MEMBERS_LOAD_MORE_LABEL = 'Load more' as const

export const FLYER_SHARE_LIST_MEMBERS_RETRY_LABEL = 'Try again' as const

export const FLYER_SHARE_LIST_MEMBERS_ERROR_MESSAGE = 'Could not load recipients.' as const

export const FLYER_SHARE_LIST_MEMBERS_EMPTY_MESSAGE = 'No recipients with email in this list.' as const

/** "Showing 50 of 128". */
export function flyerShareListMembersShownLabel(shown: number, total: number): string {
  return `Showing ${shown} of ${total}`
}
