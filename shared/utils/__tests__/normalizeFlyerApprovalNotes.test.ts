import { describe, expect, it } from 'vitest'
import { FLYER_APPROVAL_NOTES_MAX_LENGTH } from '../../constants/flyerApprovalCopy'
import { normalizeFlyerApprovalNotes } from '../normalizeFlyerApprovalNotes'

describe('normalizeFlyerApprovalNotes', () => {
  it('trims and caps length', () => {
    expect(normalizeFlyerApprovalNotes('  hello  ')).toBe('hello')
    expect(normalizeFlyerApprovalNotes(null)).toBe('')
    expect(normalizeFlyerApprovalNotes('x'.repeat(FLYER_APPROVAL_NOTES_MAX_LENGTH + 10))).toHaveLength(
      FLYER_APPROVAL_NOTES_MAX_LENGTH
    )
  })
})
