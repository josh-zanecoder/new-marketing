/** Share flyer modal: pick individual contacts or whole recipient lists. */

export const FLYER_SHARE_RECIPIENT_MODE_CONTACTS = 'contacts' as const
export const FLYER_SHARE_RECIPIENT_MODE_LISTS = 'lists' as const

export type FlyerShareRecipientMode =
  | typeof FLYER_SHARE_RECIPIENT_MODE_CONTACTS
  | typeof FLYER_SHARE_RECIPIENT_MODE_LISTS

export const FLYER_SHARE_RECIPIENT_MODE_OPTIONS: ReadonlyArray<{
  value: FlyerShareRecipientMode
  label: string
}> = [
  { value: FLYER_SHARE_RECIPIENT_MODE_CONTACTS, label: 'Contacts' },
  { value: FLYER_SHARE_RECIPIENT_MODE_LISTS, label: 'Recipient lists' }
]
