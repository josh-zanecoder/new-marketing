import { describe, expect, it } from 'vitest'
import { adminTenantProxyBlocksRequest } from '../adminTenantProxyRestrictions'

describe('adminTenantProxyBlocksRequest', () => {
  it('allows safe reads on tenant APIs', () => {
    expect(adminTenantProxyBlocksRequest('GET', '/api/v1/tenant/flyers')).toBe(false)
  })

  it('blocks AI flyer generate and revise via admin proxy', () => {
    expect(
      adminTenantProxyBlocksRequest('POST', '/api/v1/tenant/flyers/ai-create')
    ).toBe(true)
    expect(
      adminTenantProxyBlocksRequest('POST', '/api/v1/tenant/flyers/ai-create?x=1')
    ).toBe(true)
    expect(
      adminTenantProxyBlocksRequest(
        'POST',
        '/api/v1/tenant/flyers/65f000000000000000000001/ai-revise'
      )
    ).toBe(true)
  })

  it('blocks campaign authoring', () => {
    expect(adminTenantProxyBlocksRequest('POST', '/api/v1/tenant/campaigns')).toBe(true)
  })
})
