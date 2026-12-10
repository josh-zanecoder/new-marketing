import { describe, expect, it } from 'vitest'
import { parseAllowTenantRetailFlyerContact } from '../allowTenantRetailFlyerContact'

describe('parseAllowTenantRetailFlyerContact', () => {
  it('is on only for a strict true', () => {
    expect(parseAllowTenantRetailFlyerContact(true)).toBe(true)
    expect(parseAllowTenantRetailFlyerContact(false)).toBe(false)
    expect(parseAllowTenantRetailFlyerContact('true')).toBe(false)
    expect(parseAllowTenantRetailFlyerContact(undefined)).toBe(false)
  })
})
