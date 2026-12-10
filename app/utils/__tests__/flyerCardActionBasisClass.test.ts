import { describe, expect, it } from 'vitest'
import {
  FLYER_CARD_ACTIONS_PER_ROW_MAX,
  flyerCardActionBasisClass
} from '../flyerCardActionBasisClass'

describe('flyerCardActionBasisClass', () => {
  it('keeps up to four actions in one equal-width row', () => {
    expect(FLYER_CARD_ACTIONS_PER_ROW_MAX).toBe(4)
    for (const count of [1, 2, 3, 4]) {
      expect(flyerCardActionBasisClass(count)).toBe('basis-0')
    }
  })

  it('wraps five or six actions three per row', () => {
    expect(flyerCardActionBasisClass(5)).toBe('basis-[30%]')
    expect(flyerCardActionBasisClass(6)).toBe('basis-[30%]')
  })
})
