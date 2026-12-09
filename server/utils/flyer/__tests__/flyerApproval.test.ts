import { describe, expect, it } from 'vitest'
import {
  canApproveFlyers,
  flyerApprovalApiPayload,
  flyerApprovalFieldsOnAiMutation,
  flyerApprovalFieldsOnApprove,
  flyerApprovalFieldsOnNotesOnly,
  flyerLibraryExcludePendingFilter,
  isAiFlyerApprovalEnabled
} from '../flyerApproval'
import { AI_FLYER_APPROVAL_PENDING } from '~~/shared/aiFlyerApproval'
import { MARKETING_FLYERS_APPROVE_PERMISSION } from '~~/shared/constants/marketingFlyersPermissions'

const flagOnAuth = {
  type: 'tenantApiKey' as const,
  role: 'tenant' as const,
  dbName: 'db',
  tenantName: 't',
  allowTenantRequireAiFlyerApproval: true as const,
  permissions: [MARKETING_FLYERS_APPROVE_PERMISSION]
}

describe('flyerApproval', () => {
  it('is on only when require-approval flag is on the session', () => {
    expect(isAiFlyerApprovalEnabled(flagOnAuth)).toBe(true)
    expect(isAiFlyerApprovalEnabled({ ...flagOnAuth, allowTenantRequireAiFlyerApproval: undefined })).toBe(
      false
    )
  })

  it('stamps pending on AI mutations when flag is on', () => {
    expect(flyerApprovalFieldsOnAiMutation(flagOnAuth).approvalStatus).toBe(
      AI_FLYER_APPROVAL_PENDING
    )
    expect(flyerApprovalFieldsOnAiMutation({ ...flagOnAuth, allowTenantRequireAiFlyerApproval: undefined })).toEqual(
      {}
    )
  })

  it('excludes pending from library for approvers', () => {
    expect(flyerLibraryExcludePendingFilter(flagOnAuth)).toEqual({
      approvalStatus: { $ne: AI_FLYER_APPROVAL_PENDING }
    })
    expect(
      flyerLibraryExcludePendingFilter({
        ...flagOnAuth,
        permissions: []
      })
    ).toBe(null)
  })

  it('exposes canApprove for approver sessions', () => {
    const payload = flyerApprovalApiPayload(
      { approvalStatus: 'pending_approval' },
      flagOnAuth
    )
    expect(payload?.canApprove).toBe(true)
    expect(payload?.approvalNotes).toBe('')
    expect(canApproveFlyers(flagOnAuth)).toBe(true)
    expect(
      canApproveFlyers({
        ...flagOnAuth,
        permissions: [],
        tenantUserRole: 'loan-officer'
      })
    ).toBe(false)
  })

  it('stores notes on approve and on notes-only without flipping status', () => {
    const approved = flyerApprovalFieldsOnApprove(flagOnAuth, '  looks good  ')
    expect(approved.approvalStatus).toBe('approved')
    expect(approved.approvalNotes).toBe('looks good')

    const notesOnly = flyerApprovalFieldsOnNotesOnly(flagOnAuth, 'check logo')
    expect(notesOnly.approvalStatus).toBeUndefined()
    expect(notesOnly.approvalNotes).toBe('check logo')
  })
})
