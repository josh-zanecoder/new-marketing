import { describe, expect, it } from 'vitest'
import {
  FLYER_CARD_ACTIONS_GROUP_LABEL,
  FLYER_CARD_DELETE_LABEL,
  FLYER_CARD_OPEN_PREVIEW_HINT,
  FLYER_CARD_PRINT_BLOCKED_HINT,
  FLYER_CARD_PRINT_LABEL,
  FLYER_CARD_REVISE_SHORT_LABEL,
  FLYER_CARD_VIEW_LABEL
} from '../flyerCardActionsCopy'

describe('flyerCardActionsCopy', () => {
  it('exposes Print primary and secondary strip labels', () => {
    expect(FLYER_CARD_PRINT_LABEL).toBe('Print')
    expect(FLYER_CARD_VIEW_LABEL).toBe('View')
    expect(FLYER_CARD_DELETE_LABEL).toBe('Delete')
    expect(FLYER_CARD_REVISE_SHORT_LABEL).toBe('Revise')
    expect(FLYER_CARD_ACTIONS_GROUP_LABEL).toBe('Flyer actions')
    expect(FLYER_CARD_OPEN_PREVIEW_HINT).toContain('preview')
    expect(FLYER_CARD_PRINT_BLOCKED_HINT).toContain('Approve')
  })
})
