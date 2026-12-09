import { describe, expect, it } from 'vitest'
import {
  AI_FLYER_APPROVAL_APPROVED,
  AI_FLYER_APPROVAL_PENDING,
  isAiFlyerPrintableStatus,
  resolveAiFlyerApprovalStatus
} from '../aiFlyerApproval'

describe('aiFlyerApproval', () => {
  it('treats missing status as approved for legacy flyers', () => {
    expect(resolveAiFlyerApprovalStatus(undefined)).toBe(AI_FLYER_APPROVAL_APPROVED)
    expect(resolveAiFlyerApprovalStatus(null)).toBe(AI_FLYER_APPROVAL_APPROVED)
    expect(isAiFlyerPrintableStatus(undefined)).toBe(true)
  })

  it('blocks print for pending and rejected', () => {
    expect(isAiFlyerPrintableStatus(AI_FLYER_APPROVAL_PENDING)).toBe(false)
    expect(isAiFlyerPrintableStatus(AI_FLYER_APPROVAL_APPROVED)).toBe(true)
    expect(isAiFlyerPrintableStatus('rejected')).toBe(false)
  })
})