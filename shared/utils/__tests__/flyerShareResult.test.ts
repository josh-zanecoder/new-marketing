import { describe, expect, it } from 'vitest'
import {
  FLYER_SHARE_ERROR_FALLBACK_MESSAGE,
  FLYER_SHARE_RESULT_ERROR,
  FLYER_SHARE_RESULT_PARTIAL,
  FLYER_SHARE_RESULT_SUCCESS,
  flyerShareSendingSummary
} from '../../constants/flyerShareFeedbackCopy'
import { flyerShareErrorResult, flyerShareSentResult } from '../flyerShareResult'

describe('flyerShareResult', () => {
  it('reports a full send as success', () => {
    expect(flyerShareSentResult({ sent: 12, failed: 0, errors: [] })).toMatchObject({
      kind: FLYER_SHARE_RESULT_SUCCESS,
      body: 'Your flyer was emailed to 12 recipients.',
      failedEmails: []
    })
    expect(flyerShareSentResult({ sent: 1, failed: 0 }).body).toBe('Your flyer was emailed to 1 recipient.')
  })

  it('reports failures as partial with the failed addresses', () => {
    expect(
      flyerShareSentResult({ sent: 3, failed: 1, errors: ['jane@x.com: Mailbox full'] })
    ).toMatchObject({
      kind: FLYER_SHARE_RESULT_PARTIAL,
      body: 'Emailed to 3 recipients; 1 could not be delivered.',
      failedEmails: ['jane@x.com']
    })
  })

  it('uses the server message for errors, else a friendly fallback', () => {
    expect(flyerShareErrorResult({ data: { message: 'Configure a sender' } })).toMatchObject({
      kind: FLYER_SHARE_RESULT_ERROR,
      body: 'Configure a sender'
    })
    expect(flyerShareErrorResult(new Error('network')).body).toBe(FLYER_SHARE_ERROR_FALLBACK_MESSAGE)
  })

  it('summarizes what is being sent', () => {
    expect(flyerShareSendingSummary(3, 1)).toBe('3 contacts · 1 recipient list')
    expect(flyerShareSendingSummary(0, 2)).toBe('2 recipient lists')
    expect(flyerShareSendingSummary(1, 0)).toBe('1 contact')
  })
})
