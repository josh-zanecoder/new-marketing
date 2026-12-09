import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_CREATED_PENDING_APPROVAL_TOAST,
  AI_FLYER_CREATED_TOAST,
  FLYER_APPROVAL_FULL_VIEW_LABEL,
  FLYER_APPROVAL_NOTES_SAVE_LABEL,
  FLYER_PENDING_APPROVAL_NOTE_BODY,
  FLYER_PENDING_APPROVAL_NOTE_TITLE
} from '../flyerApprovalCopy'

describe('flyerApprovalCopy', () => {
  it('exposes full view and save-note labels', () => {
    expect(FLYER_APPROVAL_FULL_VIEW_LABEL).toBe('Full view')
    expect(FLYER_APPROVAL_NOTES_SAVE_LABEL).toBe('Save note')
  })

  it('explains that a pending flyer needs approval first', () => {
    expect(FLYER_PENDING_APPROVAL_NOTE_TITLE).toBe('Waiting for approval')
    expect(FLYER_PENDING_APPROVAL_NOTE_BODY).toContain('needs approval first')
    expect(AI_FLYER_CREATED_TOAST).toBe('Flyer generated')
    expect(AI_FLYER_CREATED_PENDING_APPROVAL_TOAST).toContain('approval first')
  })
})
