import { describe, expect, it } from 'vitest'
import {
  FLYERS_APPROVALS_PATH,
  FLYERS_HEADER_ADD_LABEL,
  FLYERS_HEADER_APPROVALS_LABEL,
  FLYERS_HEADER_MANAGE_CATEGORIES_LABEL,
  FLYERS_HEADER_REFRESH_LABEL
} from '../flyersPageHeaderCopy'

describe('flyersPageHeaderCopy', () => {
  it('exposes stable header labels and the approvals path', () => {
    expect(FLYERS_HEADER_ADD_LABEL).toBe('Add flyer')
    expect(FLYERS_HEADER_MANAGE_CATEGORIES_LABEL).toBe('Manage categories')
    expect(FLYERS_HEADER_APPROVALS_LABEL).toBe('Flyer approvals')
    expect(FLYERS_HEADER_REFRESH_LABEL).toBe('Refresh flyers')
    expect(FLYERS_APPROVALS_PATH).toBe('/tenant/flyers/approvals')
  })
})
