import { describe, expect, it } from 'vitest'
import {
  MARKETING_FLYERS_ADD_PERMISSION,
  MARKETING_FLYERS_APPROVE_PERMISSION,
  MARKETING_FLYERS_DELETE_PERMISSION,
  MARKETING_FLYERS_PERMISSIONS,
  MARKETING_FLYERS_READ_PERMISSION,
  MARKETING_FLYERS_SHARE_PERMISSION
} from '../marketingFlyersPermissions'

describe('marketingFlyersPermissions', () => {
  it('exposes CRM handoff codes including share', () => {
    expect(MARKETING_FLYERS_READ_PERMISSION).toBe('marketing:flyers:read')
    expect(MARKETING_FLYERS_ADD_PERMISSION).toBe('marketing:flyers:add')
    expect(MARKETING_FLYERS_DELETE_PERMISSION).toBe('marketing:flyers:delete')
    expect(MARKETING_FLYERS_APPROVE_PERMISSION).toBe('marketing:flyers:approve')
    expect(MARKETING_FLYERS_SHARE_PERMISSION).toBe('marketing:flyers:share')
    expect(MARKETING_FLYERS_PERMISSIONS).toContain('marketing:flyers:share')
  })
})
