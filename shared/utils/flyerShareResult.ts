import {
  FLYER_SHARE_ERROR_FALLBACK_MESSAGE,
  FLYER_SHARE_ERROR_TITLE,
  FLYER_SHARE_PARTIAL_TITLE,
  FLYER_SHARE_RESULT_ERROR,
  FLYER_SHARE_RESULT_PARTIAL,
  FLYER_SHARE_RESULT_SUCCESS,
  FLYER_SHARE_SUCCESS_TITLE,
  flyerSharePartialBody,
  flyerShareSuccessBody,
  type FlyerShareResultKind
} from '../constants/flyerShareFeedbackCopy'

export type FlyerShareResult = {
  kind: FlyerShareResultKind
  title: string
  body: string
  /** Addresses that failed (partial sends only). */
  failedEmails: string[]
}

/** `"jane@x.com: Mailbox full"` → `"jane@x.com"` (server error rows are `email: reason`). */
function failedEmailOf(row: string): string {
  const email = row.split(':')[0]?.trim() ?? ''
  return email || row
}

/** Result modal content for a completed share (all sent, or some failed). */
export function flyerShareSentResult(res: {
  sent: number
  failed: number
  errors?: string[]
}): FlyerShareResult {
  if (res.failed > 0) {
    return {
      kind: FLYER_SHARE_RESULT_PARTIAL,
      title: FLYER_SHARE_PARTIAL_TITLE,
      body: flyerSharePartialBody(res.sent, res.failed),
      failedEmails: (res.errors ?? []).map(failedEmailOf)
    }
  }
  return {
    kind: FLYER_SHARE_RESULT_SUCCESS,
    title: FLYER_SHARE_SUCCESS_TITLE,
    body: flyerShareSuccessBody(res.sent),
    failedEmails: []
  }
}

/** Server `data.message` from a failed `$fetch`, or the friendly fallback. */
export function flyerShareErrorResult(error: unknown): FlyerShareResult {
  const message =
    error && typeof error === 'object' && 'data' in error
      ? String((error as { data?: { message?: string } }).data?.message || '').trim()
      : ''
  return {
    kind: FLYER_SHARE_RESULT_ERROR,
    title: FLYER_SHARE_ERROR_TITLE,
    body: message || FLYER_SHARE_ERROR_FALLBACK_MESSAGE,
    failedEmails: []
  }
}
