import { describe, expect, it } from 'vitest'
import {
  FLYER_SHARE_MAX_CONTACTS,
  FLYER_SHARE_MAX_LISTS,
  FLYER_SHARE_LIST_MEMBERS_PAGE_SIZE,
  FLYER_SHARE_MAX_RECIPIENTS,
  flyerShareListMemberLabel,
  flyerShareListMembersShownLabel
} from '../constants/flyerShareCopy'
import {
  FLYER_SHARE_RECIPIENT_MODE_CONTACTS,
  FLYER_SHARE_RECIPIENT_MODE_LISTS,
  FLYER_SHARE_RECIPIENT_MODE_OPTIONS
} from '../constants/flyerShareRecipientMode'

describe('flyer share recipient modes', () => {
  it('offers Contacts first, then Recipient lists', () => {
    expect(FLYER_SHARE_RECIPIENT_MODE_OPTIONS.map((option) => option.value)).toEqual([
      FLYER_SHARE_RECIPIENT_MODE_CONTACTS,
      FLYER_SHARE_RECIPIENT_MODE_LISTS
    ])
    expect(FLYER_SHARE_RECIPIENT_MODE_OPTIONS.map((option) => option.label)).toEqual([
      'Contacts',
      'Recipient lists'
    ])
  })

  it('keeps the recipient cap above the contact cap', () => {
    expect(FLYER_SHARE_MAX_LISTS).toBe(5)
    expect(FLYER_SHARE_MAX_RECIPIENTS).toBeGreaterThan(FLYER_SHARE_MAX_CONTACTS)
  })

  it('labels list sizes', () => {
    expect(flyerShareListMemberLabel(1)).toBe('1 contact')
    expect(flyerShareListMemberLabel(42)).toBe('42 contacts')
  })

  it('pages list recipients within the API limit', () => {
    expect(FLYER_SHARE_LIST_MEMBERS_PAGE_SIZE).toBeLessThanOrEqual(100)
    expect(flyerShareListMembersShownLabel(50, 128)).toBe('Showing 50 of 128')
  })
})
