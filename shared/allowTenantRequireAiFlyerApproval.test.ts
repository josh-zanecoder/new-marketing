import { describe, expect, it } from 'vitest'
import { parseAllowTenantRequireAiFlyerApproval } from './allowTenantRequireAiFlyerApproval'

describe('parseAllowTenantRequireAiFlyerApproval', () => {
  it('is true only for exact true', () => {
    expect(parseAllowTenantRequireAiFlyerApproval(true)).toBe(true)
    expect(parseAllowTenantRequireAiFlyerApproval(false)).toBe(false)
    expect(parseAllowTenantRequireAiFlyerApproval(undefined)).toBe(false)
    expect(parseAllowTenantRequireAiFlyerApproval('true')).toBe(false)
  })
})