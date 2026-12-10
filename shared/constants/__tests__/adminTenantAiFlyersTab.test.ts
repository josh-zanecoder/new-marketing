import { describe, expect, it } from 'vitest'
import {
  ADMIN_TENANT_AI_FLYERS_PERMISSION_REDIRECT_LABEL,
  ADMIN_TENANT_AI_FLYERS_TAB,
  ADMIN_TENANT_AI_FLYERS_TAB_LABEL
} from '../adminTenantAiFlyersTab'

describe('adminTenantAiFlyersTab', () => {
  it('exposes tab id, label, and permissions redirect copy', () => {
    expect(ADMIN_TENANT_AI_FLYERS_TAB).toBe('aiFlyers')
    expect(ADMIN_TENANT_AI_FLYERS_TAB_LABEL).toBe('AI Flyers')
    expect(ADMIN_TENANT_AI_FLYERS_PERMISSION_REDIRECT_LABEL.length).toBeGreaterThan(0)
  })
})
