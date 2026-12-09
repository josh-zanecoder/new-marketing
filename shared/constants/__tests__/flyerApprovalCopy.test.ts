import { describe, expect, it } from 'vitest'
import {
  FLYER_APPROVAL_FULL_VIEW_LABEL,
  FLYER_APPROVAL_NOTES_SAVE_LABEL
} from '../flyerApprovalCopy'

describe('flyerApprovalCopy', () => {
  it('exposes full view and save-note labels', () => {
    expect(FLYER_APPROVAL_FULL_VIEW_LABEL).toBe('Full view')
    expect(FLYER_APPROVAL_NOTES_SAVE_LABEL).toBe('Save note')
  })
})
