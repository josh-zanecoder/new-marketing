/** Share flyer: sending loader + result modal copy. */

export const FLYER_SHARE_RESULT_SUCCESS = 'success' as const
export const FLYER_SHARE_RESULT_PARTIAL = 'partial' as const
export const FLYER_SHARE_RESULT_ERROR = 'error' as const

export type FlyerShareResultKind =
  | typeof FLYER_SHARE_RESULT_SUCCESS
  | typeof FLYER_SHARE_RESULT_PARTIAL
  | typeof FLYER_SHARE_RESULT_ERROR

/** Failed addresses listed in the result modal (the rest are summarized as "+N more"). */
export const FLYER_SHARE_RESULT_MAX_FAILURES_SHOWN = 5 as const

export const FLYER_SHARE_SENDING_TITLE = 'Sending your flyer…' as const

export const FLYER_SHARE_SENDING_HINT =
  'Emailing each recipient. Large recipient lists can take a minute — keep this window open.' as const

export const FLYER_SHARE_SUCCESS_TITLE = 'Flyer sent' as const

export const FLYER_SHARE_PARTIAL_TITLE = 'Flyer sent with some issues' as const

export const FLYER_SHARE_ERROR_TITLE = 'Flyer not sent' as const

export const FLYER_SHARE_ERROR_FALLBACK_MESSAGE =
  'Could not share the flyer. Check your connection and try again.' as const

export const FLYER_SHARE_FAILED_HEADING = 'Not delivered' as const

export const FLYER_SHARE_DONE_LABEL = 'Done' as const

export const FLYER_SHARE_CLOSE_LABEL = 'Close' as const

export const FLYER_SHARE_RETRY_LABEL = 'Try again' as const

export const FLYER_SHARE_RECIPIENTS_HEADING = 'Recipients' as const

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/** Loader subtitle: "3 contacts · 1 recipient list". */
export function flyerShareSendingSummary(contacts: number, lists: number): string {
  const parts: string[] = []
  if (contacts > 0) parts.push(plural(contacts, 'contact', 'contacts'))
  if (lists > 0) parts.push(plural(lists, 'recipient list', 'recipient lists'))
  return parts.join(' · ')
}

export function flyerShareSuccessBody(sent: number): string {
  return `Your flyer was emailed to ${plural(sent, 'recipient', 'recipients')}.`
}

export function flyerSharePartialBody(sent: number, failed: number): string {
  return `Emailed to ${plural(sent, 'recipient', 'recipients')}; ${failed} could not be delivered.`
}
