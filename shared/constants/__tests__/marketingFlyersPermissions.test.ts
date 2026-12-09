import { describe, expect, it } from 'vitest'
import {
  MARKETING_FLYERS_ADD_PERMISSION,
  MARKETING_FLYERS_AI_CONFIG_PERMISSION,
  MARKETING_FLYERS_APPROVE_PERMISSION,
  MARKETING_FLYERS_DELETE_PERMISSION,
  MARKETING_FLYERS_EDIT_PERMISSION,
  MARKETING_FLYERS_PERMISSIONS,
  MARKETING_FLYERS_READ_PERMISSION,
  MARKETING_FLYERS_SHARE_PERMISSION
} from '../marketingFlyersPermissions'

describe('marketingFlyersPermissions', () => {
  it('exposes CRM handoff codes for read, add, edit, delete, approve, and share', () => {
    expect(MARKETING_FLYERS_READ_PERMISSION).toBe('marketing:flyers:read')
    expect(MARKETING_FLYERS_ADD_PERMISSION).toBe('marketing:flyers:add')
    expect(MARKETING_FLYERS_EDIT_PERMISSION).toBe('marketing:flyers:edit')
    expect(MARKETING_FLYERS_DELETE_PERMISSION).toBe('marketing:flyers:delete')
    expect(MARKETING_FLYERS_APPROVE_PERMISSION).toBe('marketing:flyers:approve')
    expect(MARKETING_FLYERS_SHARE_PERMISSION).toBe('marketing:flyers:share')
    expect([...MARKETING_FLYERS_PERMISSIONS]).toEqual([
      'marketing:flyers:read',
      'marketing:flyers:add',
      'marketing:flyers:edit',
      'marketing:flyers:delete',
      'marketing:flyers:approve',
      'marketing:flyers:share',
      'marketing:flyers:ai-create',
      'marketing:flyers:ai-revise',
      'marketing:flyers:ai-config'
    ])
  })

  it('exposes the AI brand config code (brand only, never provider / model / key)', () => {
    expect(MARKETING_FLYERS_AI_CONFIG_PERMISSION).toBe('marketing:flyers:ai-config')
  })
})
