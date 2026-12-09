import { describe, expect, it } from 'vitest'
import {
  MARKETING_FLYERS_ADD_PERMISSION,
  MARKETING_FLYERS_APPROVE_PERMISSION,
  MARKETING_FLYERS_DELETE_PERMISSION,
  MARKETING_FLYERS_READ_PERMISSION,
  MARKETING_FLYERS_SHARE_PERMISSION
} from '../../constants/marketingFlyersPermissions'
import { resolveMarketingFlyersAccess } from '../marketingFlyersAccess'

describe('resolveMarketingFlyersAccess', () => {
  it('allows read/add/delete/share/AI when there is no CRM permission snapshot', () => {
    expect(
      resolveMarketingFlyersAccess({
        hasCrmPermissionSnapshot: false,
        permissions: undefined
      })
    ).toEqual({
      canReadFlyers: true,
      canAddFlyers: true,
      canDeleteFlyers: true,
      canApproveFlyers: false,
      canShareFlyers: true,
      canCreateAiFlyers: true,
      canReviseAiFlyers: true
    })
  })

  it('uses marketing:flyers:approve and share when CRM codes are present', () => {
    expect(
      resolveMarketingFlyersAccess({
        hasCrmPermissionSnapshot: true,
        permissions: [MARKETING_FLYERS_APPROVE_PERMISSION, MARKETING_FLYERS_SHARE_PERMISSION]
      })
    ).toMatchObject({
      canApproveFlyers: true,
      canShareFlyers: true
    })
    expect(
      resolveMarketingFlyersAccess({
        hasCrmPermissionSnapshot: true,
        permissions: [MARKETING_FLYERS_READ_PERMISSION]
      })
    ).toMatchObject({
      canApproveFlyers: false,
      canShareFlyers: false
    })
  })

  it('falls back to OM/Marketing role for approve when CRM codes are omitted', () => {
    expect(
      resolveMarketingFlyersAccess({
        hasCrmPermissionSnapshot: true,
        permissions: undefined,
        tenantUserRole: 'marketing'
      }).canApproveFlyers
    ).toBe(true)
  })

  it('gates add and delete independently under CRM handoff permissions', () => {
    expect(
      resolveMarketingFlyersAccess({
        hasCrmPermissionSnapshot: true,
        permissions: [MARKETING_FLYERS_READ_PERMISSION, MARKETING_FLYERS_ADD_PERMISSION]
      })
    ).toMatchObject({
      canReadFlyers: true,
      canAddFlyers: true,
      canDeleteFlyers: false,
      canShareFlyers: false
    })

    expect(
      resolveMarketingFlyersAccess({
        hasCrmPermissionSnapshot: true,
        permissions: [MARKETING_FLYERS_READ_PERMISSION, MARKETING_FLYERS_DELETE_PERMISSION]
      })
    ).toMatchObject({
      canReadFlyers: true,
      canAddFlyers: false,
      canDeleteFlyers: true
    })
  })

  it('denies read when the CRM snapshot lacks flyers read', () => {
    expect(
      resolveMarketingFlyersAccess({
        hasCrmPermissionSnapshot: true,
        permissions: []
      }).canReadFlyers
    ).toBe(false)
  })
})
