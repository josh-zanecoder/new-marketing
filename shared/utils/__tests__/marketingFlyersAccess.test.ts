import { describe, expect, it } from 'vitest'
import {
  MARKETING_FLYERS_ADD_PERMISSION,
  MARKETING_FLYERS_AI_CONFIG_PERMISSION,
  MARKETING_FLYERS_APPROVE_PERMISSION,
  MARKETING_FLYERS_DELETE_PERMISSION,
  MARKETING_FLYERS_EDIT_PERMISSION,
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
      canEditFlyers: true,
      canDeleteFlyers: true,
      canApproveFlyers: false,
      canShareFlyers: true,
      canCreateAiFlyers: true,
      canReviseAiFlyers: true,
      canConfigureAiFlyers: true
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
      canEditFlyers: false,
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
      canEditFlyers: false,
      canDeleteFlyers: true
    })
  })

  it('gates editing AE info and revision history on its own permission', () => {
    const access = (permissions: string[]) =>
      resolveMarketingFlyersAccess({ hasCrmPermissionSnapshot: true, permissions })

    expect(access([MARKETING_FLYERS_READ_PERMISSION, MARKETING_FLYERS_ADD_PERMISSION]).canEditFlyers).toBe(false)
    expect(access([MARKETING_FLYERS_READ_PERMISSION, MARKETING_FLYERS_EDIT_PERMISSION])).toMatchObject({
      canAddFlyers: false,
      canEditFlyers: true,
    })
  })

  it('gates AI brand settings on marketing:flyers:ai-config', () => {
    const access = (permissions: string[]) =>
      resolveMarketingFlyersAccess({ hasCrmPermissionSnapshot: true, permissions })

    expect(access([MARKETING_FLYERS_READ_PERMISSION]).canConfigureAiFlyers).toBe(false)
    expect(
      access([MARKETING_FLYERS_READ_PERMISSION, MARKETING_FLYERS_AI_CONFIG_PERMISSION])
        .canConfigureAiFlyers
    ).toBe(true)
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
